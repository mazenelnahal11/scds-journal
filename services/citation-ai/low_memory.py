"""Versioned 8-GB serving: quantized Qwen on CUDA and the frozen relation model on CPU."""
import hashlib
import json
import os
from pathlib import Path
import sys
import time


def verify_runtime(bundle, manifest):
    from service import verify_external_bundle
    parent = json.loads(Path(__file__).with_name('frozen_fp32_profile.json').read_text())
    verify_external_bundle(bundle, parent)
    unsigned = {k: v for k, v in manifest.items() if k != 'artifact_id'}
    raw = json.dumps(unsigned, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode()
    if hashlib.sha256(raw).hexdigest() != manifest['artifact_id']:
        raise ValueError('Runtime descriptor integrity check failed')
    root = Path(__file__).resolve().parent
    for name, digest in manifest['runtime_files'].items():
        path = (root / name).resolve()
        if not path.is_relative_to(root) or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError('Runtime file integrity check failed')
    if manifest['parent_artifact_id'] != parent['artifact_id']:
        raise ValueError('Unexpected training bundle')


class LowMemoryService:
    def __init__(self, bundle, manifest):
        verify_runtime(bundle, manifest)
        sys.path.insert(0, str(Path(bundle) / 'inference'))
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
        from peft import PeftModel
        import product_predict
        import adapt_citation
        self.torch = torch
        if not torch.cuda.is_available():
            raise RuntimeError('The 8-GB profile requires CUDA-enabled PyTorch and an NVIDIA GPU')
        torch.set_num_threads(min(4, max(1, os.cpu_count() or 1)))
        torch.backends.cuda.matmul.allow_tf32 = False
        torch.backends.cudnn.allow_tf32 = False
        self.manifest = manifest
        self.bundle = Path(bundle)
        parent = json.loads((self.bundle / 'model_manifest.json').read_text())
        spec = adapt_citation.spec()
        cache = os.environ.get('CITATION_MODEL_CACHE')
        self.tokenizer = AutoTokenizer.from_pretrained(
            spec['model_id'], revision=spec['revision'], trust_remote_code=False,
            use_fast=True, padding_side='left', cache_dir=cache)
        if self.tokenizer.pad_token_id is None:
            self.tokenizer.pad_token = self.tokenizer.eos_token
        if manifest['precision_profile'] == 'int8_fp16_cpu_relation_v1':
            quantization = BitsAndBytesConfig(load_in_8bit=True, llm_int8_threshold=6.0)
        elif manifest['precision_profile'] == 'nf4_fp16_cpu_relation_v1':
            quantization = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type='nf4',
                bnb_4bit_use_double_quant=True, bnb_4bit_compute_dtype=torch.float16)
        else: raise ValueError('Unknown serving precision profile')
        base = AutoModelForCausalLM.from_pretrained(
            spec['model_id'], revision=spec['revision'], trust_remote_code=False,
            use_safetensors=True, dtype=torch.float16, attn_implementation='sdpa',
            device_map={'': 0}, cache_dir=cache,
            quantization_config=quantization)
        self.citation = PeftModel.from_pretrained(
            base, self.bundle / 'citation_checkpoint', is_trainable=False,
            autocast_adapter_dtype=False).eval()
        self.citation.config.use_cache = False
        # Finish GPU quantization and release checkpoint readers before allocating the CPU encoder.
        self.relation = product_predict.ProductService(
            self.bundle / 'relation_checkpoint', parent['relation_manifest'], device='cpu')
        self.relation.model.window_batch = 1

    def runtime_info(self):
        return {'gpu': self.torch.cuda.get_device_name(0),
                'gpu_total_bytes': self.torch.cuda.get_device_properties(0).total_memory,
                'gpu_allocated_bytes': self.torch.cuda.memory_allocated(),
                'peak_gpu_allocated_bytes': self.torch.cuda.max_memory_allocated(),
                'relation_device': 'cpu', 'citation_device': 'cuda:0', 'quantization': self.manifest['precision_profile']}

    def citation_score(self, claim, evidence):
        import backbone_screen as screen
        import adapt_citation
        import numpy as np
        row = {'pair_id': 'service', 'claim': claim, 'evidence': evidence}
        feature = screen.encode_pair(self.tokenizer, adapt_citation.spec(), row)
        if feature['token_count'] > self.manifest['max_input_tokens']:
            raise ValueError('Shorten the claim and source passage to the serving token budget')
        with self.torch.inference_mode():
            raw = screen.score_features(self.citation, [feature], screen.answer_ids(self.tokenizer),
                                       self.tokenizer.pad_token_id, 'cuda', 1)[0]
        z = np.asarray(raw['citation_logits'], dtype=float) / self.manifest['citation_temperature']
        p = np.exp(z - z.max()); p /= p.sum()
        if not np.isfinite(p).all():
            raise RuntimeError('Non-finite citation probabilities')
        return p, float(raw['yes_no_token_mass'])

    def assess(self, claim, evidence, explain=False, request_id=None):
        import numpy as np
        import product_data
        import product_predict
        started = time.perf_counter()
        # The original branch validates text lengths, full source windows and claim coverage.
        result = self.relation.assess(claim, evidence, explain=False, request_id=request_id)
        relation_ms = (time.perf_counter() - started) * 1000
        citation_started = time.perf_counter()
        p, mass = self.citation_score(claim, evidence)
        citation_ms = (time.perf_counter() - citation_started) * 1000
        relation_total, citation_total = relation_ms, citation_ms
        target = int(p.argmax())
        result.update(model_id=self.manifest['model_id'], artifact_id=self.manifest['artifact_id'],
                      citation_member=self.manifest['citation_member'],
                      training_artifact_id=self.manifest['training_artifact_id'])
        result['citation_validity'] = {
            'verdict': product_data.VALIDITY_LABELS[target],
            'probabilities': dict(zip(product_data.VALIDITY_LABELS, map(float, p))),
            'confidence': float(p[target]), 'temperature': self.manifest['citation_temperature'],
            'answer_token_mass': mass}
        r = result['relation']; cut = self.manifest['confidence_threshold']; flags = []
        if r['confidence'] < cut: flags.append('LOW_RELATION_CONFIDENCE')
        if p[target] < cut: flags.append('LOW_CITATION_CONFIDENCE')
        if p[0] >= cut: flags.append('POSSIBLE_CITATION_MISREPRESENTATION')
        if r['probabilities']['CONTRADICT'] >= cut: flags.append('POSSIBLE_CONTRADICTION')
        if r['probabilities']['NOINFO'] >= cut: flags.append('INSUFFICIENT_SUPPORT_IN_PROVIDED_PASSAGE')
        if target == 1 and p[1] >= cut and r['verdict'] != 'SUPPORT' and r['confidence'] >= cut:
            flags.append('HEAD_DISAGREEMENT')
        if mass < .1: flags.append('LOW_ANSWER_FORMAT_MASS')
        result['flags'] = flags
        result['recommended_action'] = 'REVIEW_FLAGGED' if flags else 'EDITOR_REVIEW'
        explanation_started = time.perf_counter()
        explanation = result['explanation']
        if explain:
            fragments = product_data.fragments(evidence)
            groups = np.array_split(np.arange(len(fragments)), min(8, len(fragments)))
            measurements, relation_effects, sufficiency = [], [], []
            for group in groups:
                if not len(group): continue
                start, end = fragments[int(group[0])][0], fragments[int(group[-1])][1]
                changed = evidence[:start] + evidence[end:]
                # Empty/short interventions retain a neutral marker and the exact original quote.
                if len(changed) < 50:
                    changed = '[Source passage omitted for this sensitivity measurement.]'
                intervention_start = time.perf_counter()
                omitted, _ = self.citation_score(claim, changed)
                citation_total += (time.perf_counter() - intervention_start) * 1000
                intervention_start = time.perf_counter()
                changed_r = self.relation.assess(claim, changed, explain=False)['relation']
                relation_total += (time.perf_counter() - intervention_start) * 1000
                quote = {'start_utf16': product_predict.utf16_offset(evidence, start),
                         'end_utf16': product_predict.utf16_offset(evidence, end), 'text': evidence[start:end]}
                measurements.append({**quote, 'target_probability_drop': float(p[target] - omitted[target]),
                                     'omitted_probabilities': list(map(float, omitted))})
                relation_effects.append({**quote, 'target_probability_drop': float(
                    r['confidence'] - changed_r['probabilities'][r['verdict']])})
                intervention_start = time.perf_counter()
                alone, alone_mass = self.citation_score(claim, evidence[start:end])
                citation_total += (time.perf_counter() - intervention_start) * 1000
                sufficiency.append({**quote, 'probabilities': list(map(float, alone)), 'answer_token_mass': alone_mass})
            explanation.update(method='leave_one_fragment_group_out_with_empty_marker',
                citation_deletion_measurements=measurements,
                citation_influential_spans=sorted([x for x in measurements if x['target_probability_drop'] > 0],
                                                  key=lambda x: -x['target_probability_drop'])[:3],
                relation_influential_spans=sorted([x for x in relation_effects if x['target_probability_drop'] > 0],
                                                  key=lambda x: -x['target_probability_drop'])[:3],
                relation_interventions=len(measurements), citation_interventions=len(measurements),
                citation_sufficiency_measurements=sufficiency,
                citation_sufficiency_spans=sorted(sufficiency, key=lambda x: -x['probabilities'][1])[:3],
                citation_sufficiency_interventions=len(sufficiency),
                interventions=2 * len(measurements) + len(sufficiency),
                warning='Scores measure sensitivity to source-fragment omission. A neutral marker represents an otherwise empty passage.')
        result['timing'] = {'primary_ms': relation_ms + citation_ms,
            'explanation_ms': (time.perf_counter() - explanation_started) * 1000 if explain else 0,
            'relation_total_ms': relation_total, 'citation_total_ms': citation_total,
            'total_ms': (time.perf_counter() - started) * 1000}
        result['scope'] = 'Citation and evidence-relation assessments for this supplied claim and passage.'
        return result
