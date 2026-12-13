"""Hash the 4060 runtime; changing serving code produces a distinct artifact ID."""
import argparse
import hashlib
import json
from pathlib import Path
service=Path(__file__).resolve().parent
parser=argparse.ArgumentParser();parser.add_argument('--update-test-fixture',action='store_true');parser.add_argument('--quantization',choices=['int8','nf4'],default='int8');args=parser.parse_args()
parent=json.loads((service/'frozen_fp32_profile.json').read_text())
names=['service.py','low_memory.py','job_server.py','pdf_tools.py','run_local.py','frozen_fp32_profile.json','requirements-4060.txt']
profile={k:v for k,v in parent.items() if k!='artifact_id'}
profile.update(model_id=f'badya-citation-dual-qwen42e3-{args.quantization}-v1',precision_profile=f'{args.quantization}_fp16_cpu_relation_v1',
    parent_artifact_id=parent['artifact_id'],calibration_origin_artifact_id=parent['artifact_id'],
    max_input_tokens=4096,relation_device='cpu',citation_device='cuda:0',
    runtime_files={name:hashlib.sha256((service/name).read_bytes()).hexdigest() for name in names})
profile['artifact_id']=hashlib.sha256(json.dumps(profile,sort_keys=True,separators=(',', ':'),ensure_ascii=False).encode()).hexdigest()
(service/'model_manifest.json').write_text(json.dumps(profile,indent=2)+'\n',encoding='utf-8')
if args.update_test_fixture:
    path=service.parents[1]/'tests/fixtures/citation-service.json';fixture=json.loads(path.read_text())
    assert fixture['fixture_kind']=='synthetic_contract_fixture_not_model_quality_evidence'
    fixture['response'].update(model_id=profile['model_id'],artifact_id=profile['artifact_id'])
    path.write_text(json.dumps(fixture,indent=2)+'\n',encoding='utf-8')
print('Serving artifact:',profile['model_id'],profile['artifact_id'])
