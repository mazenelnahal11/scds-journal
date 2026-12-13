"""Private persistent queue; one model worker, authenticated polling and bounded uploads."""
import hashlib
import hmac
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import threading
import time
import traceback


def check_payload(p):
    if not isinstance(p, dict) or set(p) - {'request_id', 'claim', 'evidence', 'explain'}:
        raise ValueError('Invalid fields')
    if not isinstance(p.get('request_id'), str) or not 1 <= len(p['request_id']) <= 128:
        raise ValueError('Invalid request ID')
    if not isinstance(p.get('explain', False), bool): raise ValueError('Invalid explanation option')
    for key, lower, upper in [('claim', 10, 2000), ('evidence', 50, 12000)]:
        if not isinstance(p.get(key), str) or not lower <= len(p[key]) <= upper:
            raise ValueError('Invalid text length')
        if not p[key].strip() or any(marker in p[key] for marker in ['<|im_start|>', '<|im_end|>', '<|endoftext|>']):
            raise ValueError('Invalid text content')
    return {**p, 'explain': p.get('explain', False)}


class JobQueue:
    def __init__(self, path, manifest, factory, limit=32, retention=86400):
        self.path = str(path); Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.manifest = manifest; self.factory = factory; self.limit = limit
        self.retention = retention; self.stop = threading.Event(); self.wake = threading.Event()
        self.ready = False; self.load_error = None; self.backend = None
        with self.db() as db:
            db.execute('PRAGMA journal_mode=WAL')
            db.execute('CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, artifact TEXT NOT NULL, request_id TEXT NOT NULL, payload TEXT NOT NULL, state TEXT NOT NULL, result TEXT, error TEXT, created REAL NOT NULL, updated REAL NOT NULL)')
            db.execute("UPDATE jobs SET state='queued' WHERE state='running' AND artifact=?", (manifest['artifact_id'],))
            db.execute("UPDATE jobs SET state='failed', error='model_version_changed' WHERE state IN ('queued','running') AND artifact<>?", (manifest['artifact_id'],))
        self.thread = threading.Thread(target=self.work, daemon=True, name='citation-model-worker')
        self.thread.start()

    @contextmanager
    def db(self):
        db = sqlite3.connect(self.path, timeout=15)
        db.row_factory = sqlite3.Row
        try:
            with db: yield db
        finally: db.close()

    def submit(self, payload):
        payload = check_payload(payload)
        raw = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(',', ':'))
        jid = hashlib.sha256((self.manifest['artifact_id'] + raw).encode()).hexdigest()
        now = time.time()
        with self.db() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute("DELETE FROM jobs WHERE updated<? AND state IN ('complete','failed')", (now - self.retention,))
            old = db.execute('SELECT state FROM jobs WHERE id=?', (jid,)).fetchone()
            if not old or old['state'] == 'failed':
                count = db.execute("SELECT COUNT(*) FROM jobs WHERE state IN ('queued','running')").fetchone()[0]
                if count >= self.limit: raise OverflowError('queue_full')
                db.execute('INSERT OR REPLACE INTO jobs VALUES (?,?,?,?,?,?,?,?,?)',
                    (jid, self.manifest['artifact_id'], payload['request_id'], raw, 'queued', None, None, now, now))
        self.wake.set()
        return self.get(jid)

    def get(self, jid):
        if not re.fullmatch('[a-f0-9]{64}', jid): raise ValueError('Invalid job ID')
        with self.db() as db:
            row = db.execute('SELECT * FROM jobs WHERE id=?', (jid,)).fetchone()
            if not row: return None
            position = db.execute("SELECT COUNT(*) FROM jobs WHERE state='queued' AND created<?", (row['created'],)).fetchone()[0]
        state = 'failed' if self.load_error and row['state'] == 'queued' else row['state']
        return {'job_id': jid, 'request_id': row['request_id'], 'state': state,
                'queue_position': position if row['state'] == 'queued' else 0,
                'artifact_id': row['artifact'], 'result': json.loads(row['result']) if row['result'] else None,
                'error': 'model_load_failed' if self.load_error else row['error']}

    def work(self):
        try:
            backend = self.factory(); self.backend = backend; self.ready = True
        except Exception as error:
            self.load_error = type(error).__name__
            traceback.print_exc()
            return
        while not self.stop.is_set():
            self.wake.clear()
            with self.db() as db:
                db.execute('BEGIN IMMEDIATE')
                row = db.execute("SELECT * FROM jobs WHERE state='queued' AND artifact=? ORDER BY created LIMIT 1", (self.manifest['artifact_id'],)).fetchone()
                if row: db.execute("UPDATE jobs SET state='running',updated=? WHERE id=?", (time.time(), row['id']))
            if not row:
                self.wake.wait(1); continue
            try:
                payload = json.loads(row['payload'])
                result = backend.assess(**payload)
                encoded = json.dumps(result, ensure_ascii=False, allow_nan=False)
                if len(encoded.encode()) > 256000: raise ValueError('Response limit')
                state, error = 'complete', None
            except ValueError:
                encoded, state, error = None, 'failed', 'invalid_input_or_context_budget'
            except Exception as failure:
                # Record code locations and exception type without request text or credentials.
                locations = ' > '.join(f'{Path(frame.filename).name}:{frame.lineno}:{frame.name}'
                    for frame in traceback.extract_tb(failure.__traceback__))
                print(f'Citation worker failure: {type(failure).__name__}; {locations}', file=sys.stderr, flush=True)
                if isinstance(failure, (RuntimeError, MemoryError)):
                    message = str(failure)
                    known = ['out of memory', 'paging file', 'Expected all tensors', 'same device',
                             'mat1 and mat2', 'cublas', 'CUBLAS', 'not implemented for', 'dtype']
                    markers = [value for value in known if value in message]
                    print(f'Runtime diagnostic markers: {markers}', file=sys.stderr, flush=True)
                encoded, state, error = None, 'failed', 'inference_failed'
            with self.db() as db:
                db.execute('UPDATE jobs SET result=?,state=?,error=?,updated=? WHERE id=?',
                           (encoded, state, error, time.time(), row['id']))

    def close(self):
        self.stop.set(); self.wake.set(); self.thread.join(timeout=5)


def make_server(queue, token, address=('127.0.0.1', 8083)):
    if len(token) < 32 or any(not 32 <= ord(c) <= 126 for c in token):
        raise ValueError('Configure a private printable bearer token')
    documents = threading.BoundedSemaphore(1)
    class Handler(BaseHTTPRequestHandler):
        def setup(self):
            super().setup(); self.connection.settimeout(15)
        def log_message(self, *_): pass
        def send_json(self, status, value):
            data = json.dumps(value, allow_nan=False).encode()
            self.send_response(status); self.send_header('Content-Type', 'application/json')
            self.send_header('Cache-Control', 'no-store'); self.send_header('Content-Length', str(len(data)))
            self.end_headers(); self.wfile.write(data)
        def authorized(self):
            ok = hmac.compare_digest(self.headers.get('Authorization', '').encode(), ('Bearer ' + token).encode())
            if not ok: self.send_json(401, {'error': 'unauthorized'})
            return ok
        def do_GET(self):
            if self.path == '/health':
                self.send_json(200, {'ready': queue.ready, 'state': 'ready' if queue.ready else 'failed' if queue.load_error else 'loading',
                    'schema_version': '2', 'artifact_id': queue.manifest['artifact_id'],
                    'precision_profile': queue.manifest.get('precision_profile'), 'error': queue.load_error,
                    'runtime': queue.backend.runtime_info() if queue.ready and hasattr(queue.backend, 'runtime_info') else {}})
                return
            if not self.authorized(): return
            if self.path.startswith('/v2/citation/jobs/'):
                try: value = queue.get(self.path.rsplit('/', 1)[-1])
                except ValueError: self.send_json(422, {'error': 'invalid_job_id'}); return
                self.send_json(200 if value else 404, value or {'error': 'not_found'}); return
            self.send_json(404, {'error': 'not_found'})
        def do_POST(self):
            if not self.authorized(): return
            if self.path in ['/v2/documents/extract', '/v2/documents/retrieve']:
                if self.headers.get('Content-Type', '').split(';')[0].strip() != 'application/json':
                    self.send_json(415, {'error': 'application_json_required'}); return
                if not documents.acquire(blocking=False):
                    self.send_json(429, {'error': 'document_worker_busy'}); return
                try:
                    length = int(self.headers.get('Content-Length', '0'))
                    limit = 8_000_000 if self.path.endswith('/extract') else 500_000
                    if not 0 < length <= limit: self.send_json(413, {'error': 'request_size'}); return
                    raw = self.rfile.read(length)
                    if len(raw) != length: raise ValueError('Incomplete body')
                    if self.path.endswith('/extract'):
                        proc = subprocess.run([sys.executable, '-X', 'utf8', str(Path(__file__).with_name('pdf_tools.py'))],
                            input=raw, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=45)
                        if proc.returncode: raise ValueError('PDF extraction failed')
                        value = json.loads(proc.stdout)
                    else:
                        from pdf_tools import retrieve
                        payload = json.loads(raw)
                        value = retrieve(payload.get('text'), payload.get('claim'))
                    self.send_json(200, value)
                except (ValueError, UnicodeError, subprocess.TimeoutExpired):
                    self.send_json(422, {'error': 'invalid_document_or_text'})
                finally: documents.release()
                return
            if self.path not in ['/v2/citation/jobs', '/v2/citation/check']: self.send_json(404, {'error': 'not_found'}); return
            if self.headers.get('Content-Type', '').split(';')[0].strip() != 'application/json':
                self.send_json(415, {'error': 'application_json_required'}); return
            if queue.load_error: self.send_json(503, {'error': 'model_load_failed'}); return
            try:
                length = int(self.headers.get('Content-Length', '0'))
                if not 0 < length <= 64000: self.send_json(413, {'error': 'request_size'}); return
                data = self.rfile.read(length)
                if len(data) != length: raise ValueError('Incomplete body')
                result = queue.submit(json.loads(data))
                if self.path.endswith('/check'):
                    deadline = time.monotonic() + 120
                    while result['state'] in ['queued', 'running'] and time.monotonic() < deadline:
                        time.sleep(.1); result = queue.get(result['job_id'])
                    if result['state'] == 'complete': self.send_json(200, result['result'])
                    else: self.send_json(503, {'error': result['error'] or 'check_still_queued'})
                else: self.send_json(202, result)
            except OverflowError: self.send_json(429, {'error': 'queue_full'})
            except (ValueError, UnicodeError): self.send_json(422, {'error': 'invalid_input'})
    return ThreadingHTTPServer(address, Handler)
