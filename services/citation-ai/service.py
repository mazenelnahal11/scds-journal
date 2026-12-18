"""Launch the journal's verified, external schema-2 FP32 inference bundle."""
import hashlib
import json
import os
from pathlib import Path
import sys

def verify_external_bundle(bundle, expected):
    bundle=Path(bundle).resolve()
    manifest=json.loads((bundle/'model_manifest.json').read_text(encoding='utf-8'))
    unsigned={k:v for k,v in manifest.items() if k!='artifact_id'}
    canonical=json.dumps(unsigned,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False).encode()
    if hashlib.sha256(canonical).hexdigest()!=expected['artifact_id'] or manifest.get('artifact_id')!=expected['artifact_id']:
        raise ValueError('Bundle does not match the active journal model')
    if manifest['model_id']!=expected['model_id'] or manifest.get('precision_profile')!='fp32_no_tf32':
        raise ValueError('Unexpected model or precision profile')
    for name,sha in manifest['files'].items():
        p=(bundle/name).resolve()
        if not p.is_relative_to(bundle) or not p.is_file() or hashlib.sha256(p.read_bytes()).hexdigest()!=sha:
            raise ValueError('Bundle file verification failed')
    for source in (bundle/'inference').rglob('*.py'):
        if source.relative_to(bundle).as_posix() not in manifest['files']:
            raise ValueError('Unexpected executable source in the checkpoint bundle')
    return manifest

def main():
    token=os.environ.get('CITATION_AI_TOKEN','')
    if len(token)<32 or any(not 32<=ord(c)<=126 for c in token):raise ValueError('Configure a private printable ASCII CITATION_AI_TOKEN of at least 32 characters')
    backend_mode=os.environ.get('CITATION_AI_BACKEND','').strip().lower()
    bundle_env=os.environ.get('CITATION_MODEL_BUNDLE','').strip()
    if backend_mode=='open' or (not backend_mode and not bundle_env):
        from open_backend import OpenCitationService
        from job_server import JobQueue, make_server
        manifest_path=Path(os.environ.get('CITATION_AI_MANIFEST_PATH',str(Path(__file__).with_name('open_manifest.json'))))
        expected=json.loads(manifest_path.read_text(encoding='utf-8'))
        state_dir=Path(os.environ.get('CITATION_AI_STATE_DIR',str(Path(__file__).resolve().parents[2]/'.citation-ai'/'state')))
        queue=JobQueue(state_dir/'jobs.sqlite3',expected,lambda:OpenCitationService(expected,device=os.environ.get('CITATION_AI_DEVICE')))
        server=make_server(queue,token,(os.environ.get('CITATION_AI_HOST','127.0.0.1'),int(os.environ.get('CITATION_AI_PORT','8083'))))
        print('Open citation queue started:',expected['model_id'],expected['artifact_id'],flush=True)
        try:server.serve_forever()
        finally:server.server_close();queue.close()
        return
    expected=json.loads(Path(__file__).with_name('model_manifest.json').read_text(encoding='utf-8'))
    bundle=Path(bundle_env).resolve()
    if expected.get('precision_profile') in ['nf4_fp16_cpu_relation_v1','int8_fp16_cpu_relation_v1']:
        from low_memory import LowMemoryService, verify_runtime
        from job_server import JobQueue, make_server
        verify_runtime(bundle,expected)
        queue=JobQueue(Path(os.environ.get('CITATION_AI_STATE_DIR',str(bundle.parent/'citation-service-state')))/'jobs.sqlite3',
                       expected,lambda:LowMemoryService(bundle,expected))
        server=make_server(queue,token,(os.environ.get('CITATION_AI_HOST','127.0.0.1'),int(os.environ.get('CITATION_AI_PORT','8083'))))
        print('Citation queue started:',expected['model_id'],expected['artifact_id'],flush=True)
        try:server.serve_forever()
        finally:server.server_close();queue.close()
        return
    verify_external_bundle(bundle,expected)  # Verify code and weights before importing external code.
    sys.path.insert(0,str(bundle/'inference'))
    from instruction_service import InstructionService
    from product_api import make_server
    backend=InstructionService(bundle,device=os.environ.get('CITATION_AI_DEVICE','cuda'))
    server=make_server(backend,token,(os.environ.get('CITATION_AI_HOST','127.0.0.1'),int(os.environ.get('CITATION_AI_PORT','8083'))))
    print('Citation service ready:',expected['model_id'],expected['artifact_id'],flush=True)
    try:server.serve_forever()
    finally:server.server_close()

if __name__=='__main__':main()
