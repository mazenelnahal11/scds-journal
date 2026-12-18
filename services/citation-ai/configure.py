"""Configure a private local AI service and connect this journal's server environment."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import sys
from zipfile import ZipFile
from service import verify_external_bundle
from low_memory import verify_runtime

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--bundle',required=True,help='Frozen checkpoint directory or ZIP')
    parser.add_argument('--cache',help='Persistent public-model cache directory')
    parser.add_argument('--port',type=int,default=8083)
    args=parser.parse_args()
    if not 1024<=args.port<=65535:raise ValueError('Choose an unprivileged local port')
    service=Path(__file__).resolve().parent;root=service.parents[1]
    private=root/'.citation-ai';private.mkdir(exist_ok=True)
    bundle=Path(args.bundle).resolve()
    if bundle.is_file():
        destination=(private/'bundle').resolve()
        with ZipFile(bundle) as archive:
            if archive.testzip() or sum(x.file_size for x in archive.infolist())>300_000_000:
                raise ValueError('Checkpoint archive integrity or size check failed')
            if len(archive.namelist())!=len(set(archive.namelist())):raise ValueError('Duplicate archive members')
            for item in archive.infolist():
                target=(destination/item.filename).resolve()
                if not target.is_relative_to(destination):raise ValueError('Invalid archive member path')
                if item.is_dir():target.mkdir(parents=True,exist_ok=True);continue
                blob=archive.read(item)
                if target.exists() and target.read_bytes()!=blob:raise ValueError('The destination contains another bundle')
                target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(blob)
        bundle=destination
    expected=json.loads((service/'frozen_fp32_profile.json').read_text())
    active=json.loads((service/'model_manifest.json').read_text())
    if active.get('precision_profile') in ['nf4_fp16_cpu_relation_v1','int8_fp16_cpu_relation_v1']:
        verify_runtime(bundle,active)
    else:
        verify_external_bundle(bundle,expected)
    config_path=private/'config.json'
    old=json.loads(config_path.read_text(encoding='utf-8-sig')) if config_path.exists() else {}
    config={'python':sys.executable,'CITATION_MODEL_BUNDLE':str(bundle),
        'CITATION_MODEL_CACHE':str(Path(args.cache).resolve() if args.cache else private/'model-cache'),
        'CITATION_AI_STATE_DIR':str(private/'state'),
        'CITATION_AI_TOKEN':old.get('CITATION_AI_TOKEN') or secrets.token_hex(32),'port':args.port}
    config_path.write_text(json.dumps(config,indent=2),encoding='utf-8')
    environment=root/'.env.local';text=environment.read_text(encoding='utf-8-sig') if environment.exists() else ''
    for key,value in {'CITATION_AI_MODE':'live','CITATION_AI_SERVICE_URL':f'http://127.0.0.1:{args.port}',
        'CITATION_AI_TOKEN':config['CITATION_AI_TOKEN'],'CITATION_AI_TIMEOUT_MS':'180000',
        'CITATION_AI_MANIFEST_PATH':str(service/'model_manifest.json')}.items():
        line=key+'='+json.dumps(value)
        if re.search(r'^'+key+'=',text,re.M):text=re.sub(r'^'+key+'=.*$',lambda _:line,text,flags=re.M)
        else:text+='\n'+line
    environment.write_text(text.strip()+'\n',encoding='utf-8')
    print('Verified bundle and saved private AI configuration. Start with npm run ai:start.')

if __name__=='__main__':main()
