"""Serving bundle identity checks, with synthetic byte fixtures only."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from service import verify_external_bundle

class ServingReceiptTests(unittest.TestCase):
    def test_git_checkout_preserves_serving_receipt_bytes(self):
        service = Path(__file__).resolve().parent
        manifest = json.loads((service / 'model_manifest.json').read_text(encoding='utf-8'))
        for name, digest in manifest['runtime_files'].items():
            with self.subTest(name=name):
                self.assertEqual(hashlib.sha256((service / name).read_bytes()).hexdigest(), digest)

class LoaderTests(unittest.TestCase):
    def setUp(self):
        root=Path(__file__).resolve().parent/'test_tmp';root.mkdir(exist_ok=True)
        self.temp=tempfile.TemporaryDirectory(dir=root);self.root=Path(self.temp.name)
        (self.root/'weights.bin').write_bytes(b'synthetic loader fixture, not neural weights')
        self.manifest={'model_id':'synthetic-test-only','precision_profile':'fp32_no_tf32',
                       'files':{'weights.bin':hashlib.sha256((self.root/'weights.bin').read_bytes()).hexdigest()}}
        self.save()
    def save(self):
        unsigned={k:v for k,v in self.manifest.items() if k!='artifact_id'}
        self.manifest['artifact_id']=hashlib.sha256(json.dumps(unsigned,sort_keys=True,separators=(',', ':'),ensure_ascii=False).encode()).hexdigest()
        (self.root/'model_manifest.json').write_text(json.dumps(self.manifest))
    def tearDown(self):self.temp.cleanup()
    def test_verified_bytes_load(self):
        self.assertEqual(verify_external_bundle(self.root,self.manifest)['artifact_id'],self.manifest['artifact_id'])
    def test_wrong_expected_artifact_is_rejected(self):
        with self.assertRaises(ValueError):verify_external_bundle(self.root,{**self.manifest,'artifact_id':'0'*64})
    def test_changed_weight_bytes_are_rejected(self):
        (self.root/'weights.bin').write_bytes(b'changed')
        with self.assertRaises(ValueError):verify_external_bundle(self.root,self.manifest)
    def test_manifest_edits_require_a_new_identity(self):
        data={**self.manifest,'model_id':'changed'};(self.root/'model_manifest.json').write_text(json.dumps(data))
        with self.assertRaises(ValueError):verify_external_bundle(self.root,self.manifest)
    def test_path_traversal_is_rejected(self):
        self.manifest['files']={'../outside.bin':'0'*64};self.save()
        with self.assertRaises(ValueError):verify_external_bundle(self.root,self.manifest)
    def test_precision_cannot_change_under_the_frozen_contract(self):
        self.manifest['precision_profile']='bf16';self.save()
        with self.assertRaises(ValueError):verify_external_bundle(self.root,self.manifest)

if __name__=='__main__':unittest.main(verbosity=2)
