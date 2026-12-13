"""Queue, authentication, recovery and real PDF parsing tests; inference is explicitly simulated."""
import base64
import hashlib
import http.client
import json
from pathlib import Path
import tempfile
import threading
import time
import unittest
from job_server import JobQueue, check_payload, make_server
from pdf_tools import extract, retrieve

PAYLOAD = {'request_id': 'fixture', 'claim': 'The trial reduced the measured risk by 20 percent.',
           'evidence': 'The randomized trial reported a 20 percent reduction in the measured risk. Follow-up lasted twelve months.', 'explain': False}
MANIFEST = {'artifact_id': 'a' * 64, 'precision_profile': 'synthetic_test_only'}


def pdf_bytes(text):
    value = text.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
    stream = f'BT /F1 12 Tf 40 750 Td ({value}) Tj ET'.encode()
    objects = [b'<< /Type /Catalog /Pages 2 0 R >>', b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        b'<< /Length ' + str(len(stream)).encode() + b' >>\nstream\n' + stream + b'\nendstream']
    result = bytearray(b'%PDF-1.4\n'); offsets = [0]
    for i, value in enumerate(objects, 1):
        offsets.append(len(result)); result.extend(f'{i} 0 obj\n'.encode() + value + b'\nendobj\n')
    start = len(result)
    result.extend(f'xref\n0 {len(offsets)}\n0000000000 65535 f \n'.encode())
    for offset in offsets[1:]: result.extend(f'{offset:010d} 00000 n \n'.encode())
    result.extend(f'trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF'.encode())
    return bytes(result)


class FakeBackend:
    def __init__(self): self.calls = 0; self.fail = False
    def assess(self, **payload):
        self.calls += 1
        if self.fail: raise ValueError('Explicit test failure')
        return {'fixture_only': True, 'request_id': payload['request_id']}


class QueueTests(unittest.TestCase):
    def setUp(self):
        root = Path(__file__).resolve().parent / 'test_tmp'; root.mkdir(exist_ok=True)
        self.temp = tempfile.TemporaryDirectory(dir=root); self.backend = FakeBackend()
        self.queue = JobQueue(Path(self.temp.name) / 'jobs.sqlite3', MANIFEST, lambda: self.backend)
    def tearDown(self): self.queue.close(); self.temp.cleanup()
    def completed(self, jid):
        for _ in range(200):
            result = self.queue.get(jid)
            if result['state'] in ['complete', 'failed']: return result
            time.sleep(.01)
        self.fail('Queue completion timeout')
    def test_job_roundtrip_and_deduplication(self):
        first = self.queue.submit(PAYLOAD); result = self.completed(first['job_id'])
        self.assertEqual(result['state'], 'complete'); self.assertTrue(result['result']['fixture_only'])
        self.assertEqual(self.queue.submit(PAYLOAD)['job_id'], first['job_id'])
        self.assertEqual(self.backend.calls, 1)
    def test_explanation_requests_have_separate_identity(self):
        a = self.queue.submit(PAYLOAD)
        b = self.queue.submit({**PAYLOAD, 'explain': True})
        self.assertNotEqual(a['job_id'], b['job_id'])
        self.completed(b['job_id'])
    def test_failed_inference_is_retryable(self):
        self.backend.fail = True; jid = self.queue.submit(PAYLOAD)['job_id']
        self.assertEqual(self.completed(jid)['state'], 'failed')
        self.backend.fail = False; self.queue.submit(PAYLOAD)
        self.assertEqual(self.completed(jid)['state'], 'complete')
    def test_invalid_text_and_nonboolean_options_are_rejected(self):
        for value in [None, [], {**PAYLOAD, 'evidence': ''}, {**PAYLOAD, 'explain': 'false'}, {**PAYLOAD, 'extra': 'x'}]:
            with self.assertRaises(ValueError): check_payload(value)
    def test_unknown_ids_and_path_injection(self):
        self.assertIsNone(self.queue.get('b' * 64))
        with self.assertRaises(ValueError): self.queue.get('../../jobs')
    def test_http_authentication_jobs_and_payload_limits(self):
        token = 'synthetic-test-token-' + 'x' * 32
        server = make_server(self.queue, token, ('127.0.0.1', 0))
        thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
        def request(method, path, value=None, authenticated=True):
            conn = http.client.HTTPConnection(*server.server_address, timeout=5)
            headers = {'Content-Type': 'application/json'}
            if authenticated: headers['Authorization'] = 'Bearer ' + token
            conn.request(method, path, json.dumps(value) if value is not None else None, headers)
            response = conn.getresponse(); result = response.status, json.loads(response.read()); conn.close(); return result
        try:
            self.assertEqual(request('POST', '/v2/citation/jobs', PAYLOAD, False)[0], 401)
            status, result = request('POST', '/v2/citation/jobs', PAYLOAD)
            self.assertEqual(status, 202); self.completed(result['job_id'])
            self.assertEqual(request('GET', '/v2/citation/jobs/' + result['job_id'])[1]['state'], 'complete')
            self.assertEqual(request('GET', '/v2/citation/jobs/' + result['job_id'], authenticated=False)[0], 401)
            self.assertEqual(request('POST', '/v2/citation/jobs', {**PAYLOAD, 'evidence': 'x' * 65000})[0], 413)
            self.assertTrue(request('GET', '/health', authenticated=False)[1]['ready'])
        finally: server.shutdown(); server.server_close(); thread.join()
    def test_recovery_of_interrupted_job(self):
        jid = self.queue.submit(PAYLOAD)['job_id']; self.completed(jid); self.queue.close()
        with self.queue.db() as db:
            db.execute("UPDATE jobs SET state='running',result=NULL WHERE id=?", (jid,))
        self.queue = JobQueue(Path(self.temp.name) / 'jobs.sqlite3', MANIFEST, lambda: self.backend)
        self.assertEqual(self.completed(jid)['state'], 'complete')
    def test_queue_capacity(self):
        self.queue.close(); self.queue.limit = 0
        with self.assertRaises(OverflowError): self.queue.submit(PAYLOAD)
    def test_authenticated_pdf_endpoint_and_recovery_after_bad_input(self):
        token='synthetic-document-test-'+'x'*32
        server=make_server(self.queue,token,('127.0.0.1',0))
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        def post(value,authenticated=True):
            client=http.client.HTTPConnection(*server.server_address,timeout=15)
            headers={'Content-Type':'application/json'}
            if authenticated:headers['Authorization']='Bearer '+token
            client.request('POST','/v2/documents/extract',json.dumps(value),headers)
            response=client.getresponse();result=response.status,json.loads(response.read());client.close();return result
        try:
            self.assertEqual(post({'pdf_base64':'bad!'},False)[0],401)
            self.assertEqual(post({'pdf_base64':'bad!'})[0],422)
            pdf=pdf_bytes('A randomized trial reported lower risk in participants [1]. Follow-up lasted twelve months.')
            status,result=post({'pdf_base64':base64.b64encode(pdf).decode()})
            self.assertEqual(status,200);self.assertEqual(len(result['citation_contexts']),1)
        finally:server.shutdown();server.server_close();thread.join()


class DocumentTests(unittest.TestCase):
    def test_real_pdf_text_contexts_and_hash(self):
        text = 'A randomized trial reported a reduction in risk [1]. Follow-up lasted twelve months.'
        pdf = pdf_bytes(text)
        result = extract({'pdf_base64': base64.b64encode(pdf).decode()})
        self.assertIn(text, result['text']); self.assertEqual(result['document_sha256'], hashlib.sha256(pdf).hexdigest())
        self.assertEqual(result['citation_contexts'][0]['citation_markers'], ['[1]'])
        self.assertEqual(result['page_count'], 1)
    def test_retrieval_prefers_literal_relevant_sentences(self):
        text = 'The randomized trial reduced measured risk by 20 percent. Penguins live in cold coastal habitats. The follow-up measured adverse events.'
        result = retrieve(text, PAYLOAD['claim'])
        self.assertIn('The randomized trial reduced measured risk by 20 percent.', result['evidence'])
        self.assertNotIn('Penguins', result['evidence'])
        self.assertTrue(all(x['text'] in text for x in result['retrieved_sentences']))
    def test_invalid_pdf_and_blank_pdf_fail(self):
        for encoded in ['bad!', base64.b64encode(b'not a pdf').decode(), base64.b64encode(pdf_bytes('')).decode()]:
            with self.assertRaises(ValueError): extract({'pdf_base64': encoded})


if __name__ == '__main__': unittest.main(verbosity=2)
