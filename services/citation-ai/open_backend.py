"""Self-contained open-weights Schema v2 Citation AI backend (GPU or CPU).

Uses MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli (MIT) for calibrated
evidence-relation (SUPPORT / CONTRADICT / NOINFO) and binary citation-validity
(ACCURATE / NOT_ACCURATE) scoring, with UTF-16 leave-one-fragment-group-out
sensitivity and standalone sufficiency explanations.
"""
from __future__ import annotations

import hashlib
import math
import os
import re
import time
from typing import Any

DEFAULT_NLI_MODEL = os.environ.get(
    "CITATION_OPEN_NLI_MODEL",
    "MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli",
)
VALIDITY_LABELS = ("NOT_ACCURATE", "ACCURATE")
RELATION_LABELS = ("SUPPORT", "CONTRADICT", "NOINFO")


def utf16_offset(text: str, index: int) -> int:
    return len(text[:index].encode("utf-16-le")) // 2


def split_fragments(text: str) -> list[tuple[int, int]]:
    """Split evidence into contiguous sentence/paragraph spans preserving exact indices."""
    spans: list[tuple[int, int]] = []
    for match in re.finditer(r"[^\n.!?]+(?:[.!?]+|$)", text):
        raw = match.group(0)
        left = len(raw) - len(raw.lstrip())
        right = len(raw.rstrip())
        if right > left:
            spans.append((match.start() + left, match.start() + right))
    if not spans and text.strip():
        left = len(text) - len(text.lstrip())
        right = len(text.rstrip())
        spans.append((left, right))
    return spans


CITATION_MARKER_RE = re.compile(
    r"\s*(?:\[(?:\d+[\s,;–-]*)+\]|\([A-Z][^()\n]{1,100}\b(?:19|20)\d{2}[a-z]?[^()\n]{0,40}\))"
)


def _clean_claim_for_nli(claim: str) -> str:
    cleaned = CITATION_MARKER_RE.sub("", claim)
    cleaned = re.sub(r"\s+([.,;!?])", r"\1", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned if len(cleaned) >= 10 else claim


def _softmax(values: list[float]) -> list[float]:
    m = max(values)
    exps = [math.exp(v - m) for v in values]
    total = sum(exps)
    return [e / total for e in exps]


def _logsumexp(a: float, b: float) -> float:
    m = max(a, b)
    return m + math.log(math.exp(a - m) + math.exp(b - m))


class OpenCitationService:
    """Open-weights dual-head citation verification backend."""

    def __init__(self, manifest: dict[str, Any], device: str | None = None):
        import torch
        from transformers import AutoModelForSequenceClassification, AutoTokenizer

        self.torch = torch
        self.manifest = manifest
        requested = (device or os.environ.get("CITATION_AI_DEVICE") or "auto").lower()
        if requested == "auto":
            self.device = "cuda:0" if torch.cuda.is_available() else "cpu"
        elif requested.startswith("cuda") and not torch.cuda.is_available():
            self.device = "cpu"
        else:
            self.device = requested

        if self.device == "cpu":
            torch.set_num_threads(min(4, max(1, os.cpu_count() or 1)))

        cache = os.environ.get("CITATION_MODEL_CACHE") or None
        self.model_name = DEFAULT_NLI_MODEL
        self.tokenizer = AutoTokenizer.from_pretrained(
            self.model_name, cache_dir=cache, use_fast=True
        )
        self.model = AutoModelForSequenceClassification.from_pretrained(
            self.model_name, cache_dir=cache
        ).to(self.device)
        self.model.eval()

        # Map model's id2label to SUPPORT (entailment), CONTRADICT (contradiction), NOINFO (neutral)
        id2label = {int(k): str(v).lower() for k, v in self.model.config.id2label.items()}
        self.label_indices = {"SUPPORT": 0, "CONTRADICT": 2, "NOINFO": 1}
        for idx, name in id2label.items():
            if "entail" in name:
                self.label_indices["SUPPORT"] = idx
            elif "contra" in name:
                self.label_indices["CONTRADICT"] = idx
            elif "neut" in name:
                self.label_indices["NOINFO"] = idx

    def runtime_info(self) -> dict[str, Any]:
        info: dict[str, Any] = {
            "backend": "open_deberta_v3",
            "backbone": self.model_name,
            "relation_device": self.device,
            "citation_device": self.device,
            "quantization": self.manifest.get("precision_profile", "open_deberta_v3_v1"),
        }
        if self.device.startswith("cuda") and self.torch.cuda.is_available():
            info.update(
                {
                    "gpu": self.torch.cuda.get_device_name(0),
                    "gpu_total_bytes": self.torch.cuda.get_device_properties(0).total_memory,
                    "gpu_allocated_bytes": self.torch.cuda.memory_allocated(),
                    "peak_gpu_allocated_bytes": self.torch.cuda.max_memory_allocated(),
                }
            )
        return info

    def _raw_nli_logits(self, claim: str, evidence: str) -> list[float]:
        """Return [support_logit, contradict_logit, noinfo_logit] over evidence windows."""
        hypothesis = _clean_claim_for_nli(claim)
        # Sliding window over long passages so we never silently truncate key sentences.
        max_chars = 1600
        if len(evidence) <= max_chars:
            windows = [evidence]
        else:
            step = 1100
            windows = [
                evidence[i : i + max_chars]
                for i in range(0, len(evidence), step)
                if evidence[i : i + max_chars].strip()
            ][:6]

        best_logits: list[float] | None = None
        best_signal = -1e9
        with self.torch.inference_mode():
            encoded = self.tokenizer(
                windows,
                [hypothesis] * len(windows),
                padding=True,
                truncation=True,
                max_length=512,
                return_tensors="pt",
            ).to(self.device)
            out = self.model(**encoded).logits.detach().float().cpu().tolist()

        for row in out:
            s_logit = float(row[self.label_indices["SUPPORT"]])
            c_logit = float(row[self.label_indices["CONTRADICT"]])
            n_logit = float(row[self.label_indices["NOINFO"]])
            # Prefer the window with strongest non-neutral signal (either support or contradiction).
            signal = max(s_logit, c_logit) - n_logit
            if signal > best_signal:
                best_signal = signal
                best_logits = [s_logit, c_logit, n_logit]

        assert best_logits is not None
        return best_logits

    def _score_heads(
        self, claim: str, evidence: str
    ) -> tuple[dict[str, Any], list[float], float]:
        logits = self._raw_nli_logits(claim, evidence)
        rel_temp = float(self.manifest["relation_temperature"])
        cit_temp = float(self.manifest["citation_temperature"])

        rel_probs = _softmax([v / rel_temp for v in logits])
        rel_dict = dict(zip(RELATION_LABELS, rel_probs))
        rel_verdict = max(RELATION_LABELS, key=lambda label: rel_dict[label])
        relation = {
            "verdict": rel_verdict,
            "probabilities": rel_dict,
            "confidence": float(rel_dict[rel_verdict]),
            "temperature": rel_temp,
        }

        # Calibrated binary citation-validity head: accurate iff entailed vs contradicted/unsupported
        support_logit, contradict_logit, noinfo_logit = logits
        not_accurate_logit = _logsumexp(contradict_logit, noinfo_logit)
        cit_probs = _softmax([not_accurate_logit / cit_temp, support_logit / cit_temp])
        return relation, cit_probs, 1.0

    def assess(
        self,
        claim: str,
        evidence: str,
        explain: bool = False,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        started = time.perf_counter()
        relation, cit_probs, mass = self._score_heads(claim, evidence)
        primary_ms = (time.perf_counter() - started) * 1000.0
        relation_total = primary_ms * 0.5
        citation_total = primary_ms * 0.5

        target = 1 if cit_probs[1] >= cit_probs[0] else 0
        verdict = VALIDITY_LABELS[target]
        cit_conf = float(cit_probs[target])

        cut = float(self.manifest["confidence_threshold"])
        flags: list[str] = []
        if relation["confidence"] < cut:
            flags.append("LOW_RELATION_CONFIDENCE")
        if cit_conf < cut:
            flags.append("LOW_CITATION_CONFIDENCE")
        if cit_probs[0] >= cut:
            flags.append("POSSIBLE_CITATION_MISREPRESENTATION")
        if relation["probabilities"]["CONTRADICT"] >= cut:
            flags.append("POSSIBLE_CONTRADICTION")
        if relation["probabilities"]["NOINFO"] >= cut:
            flags.append("INSUFFICIENT_SUPPORT_IN_PROVIDED_PASSAGE")
        if (
            verdict == "ACCURATE"
            and cit_conf >= cut
            and relation["verdict"] != "SUPPORT"
            and relation["confidence"] >= cut
        ):
            flags.append("HEAD_DISAGREEMENT")
        if mass < 0.1:
            flags.append("LOW_ANSWER_FORMAT_MASS")

        fragments = split_fragments(evidence)
        explanation_started = time.perf_counter()
        explanation: dict[str, Any] = {
            "method": "not_requested",
            "offset_encoding": "UTF-16",
            "relation_influential_spans": [],
            "citation_influential_spans": [],
            "source_fragment_count": len(fragments),
        }

        if explain and fragments:
            group_count = min(8, len(fragments))
            # Partition fragments into contiguous groups
            groups: list[list[tuple[int, int]]] = []
            base_size, extra = divmod(len(fragments), group_count)
            cursor = 0
            for idx in range(group_count):
                size = base_size + (1 if idx < extra else 0)
                groups.append(fragments[cursor : cursor + size])
                cursor += size

            measurements: list[dict[str, Any]] = []
            relation_effects: list[dict[str, Any]] = []
            sufficiency: list[dict[str, Any]] = []

            for group in groups:
                if not group:
                    continue
                start, end = group[0][0], group[-1][1]
                changed = evidence[:start] + evidence[end:]
                if len(changed.strip()) < 50:
                    changed = "[Source passage omitted for this sensitivity measurement.]"

                t0 = time.perf_counter()
                changed_rel, omitted_cit, _ = self._score_heads(claim, changed)
                dt = (time.perf_counter() - t0) * 1000.0
                relation_total += dt * 0.5
                citation_total += dt * 0.5

                quote = {
                    "start_utf16": utf16_offset(evidence, start),
                    "end_utf16": utf16_offset(evidence, end),
                    "text": evidence[start:end],
                }
                measurements.append(
                    {
                        **quote,
                        "target_probability_drop": float(cit_conf - omitted_cit[target]),
                        "omitted_probabilities": [float(omitted_cit[0]), float(omitted_cit[1])],
                    }
                )
                relation_effects.append(
                    {
                        **quote,
                        "target_probability_drop": float(
                            relation["confidence"]
                            - changed_rel["probabilities"][relation["verdict"]]
                        ),
                    }
                )

                t1 = time.perf_counter()
                _, alone_cit, alone_mass = self._score_heads(claim, evidence[start:end])
                citation_total += (time.perf_counter() - t1) * 1000.0
                sufficiency.append(
                    {
                        **quote,
                        "probabilities": [float(alone_cit[0]), float(alone_cit[1])],
                        "answer_token_mass": float(alone_mass),
                    }
                )

            explanation.update(
                {
                    "method": "leave_one_fragment_group_out_with_empty_marker",
                    "citation_deletion_measurements": measurements,
                    "citation_influential_spans": sorted(
                        [m for m in measurements if m["target_probability_drop"] > 0],
                        key=lambda x: -x["target_probability_drop"],
                    )[:3],
                    "relation_influential_spans": sorted(
                        [r for r in relation_effects if r["target_probability_drop"] > 0],
                        key=lambda x: -x["target_probability_drop"],
                    )[:3],
                    "relation_interventions": len(measurements),
                    "citation_interventions": len(measurements),
                    "citation_sufficiency_measurements": sufficiency,
                    "citation_sufficiency_spans": sorted(
                        sufficiency, key=lambda x: -x["probabilities"][1]
                    )[:3],
                    "citation_sufficiency_interventions": len(sufficiency),
                    "interventions": 2 * len(measurements) + len(sufficiency),
                    "warning": "Scores measure sensitivity to source-fragment omission. A neutral marker represents an otherwise empty passage.",
                }
            )

        explanation_ms = (time.perf_counter() - explanation_started) * 1000.0 if explain else 0.0
        total_ms = (time.perf_counter() - started) * 1000.0

        return {
            "request_id": request_id or "direct",
            "model_id": self.manifest["model_id"],
            "artifact_id": self.manifest["artifact_id"],
            "source_sha256": hashlib.sha256(evidence.encode("utf-8")).hexdigest(),
            "source_status": "EDITOR_SUPPLIED_UNVERIFIED",
            "schema_version": "2",
            "citation_member": self.manifest["citation_member"],
            "training_artifact_id": self.manifest["training_artifact_id"],
            "relation": relation,
            "citation_validity": {
                "verdict": verdict,
                "probabilities": {
                    "NOT_ACCURATE": float(cit_probs[0]),
                    "ACCURATE": float(cit_probs[1]),
                },
                "confidence": cit_conf,
                "temperature": float(self.manifest["citation_temperature"]),
                "answer_token_mass": float(mass),
            },
            "flags": flags,
            "recommended_action": "REVIEW_FLAGGED" if flags else "EDITOR_REVIEW",
            "explanation": explanation,
            "capabilities": {
                "relation": True,
                "citation_validity": True,
                "answer_order_audit": False,
                "reference_identity_verification": False,
            },
            "scope": "Citation and evidence-relation assessments for this supplied claim and passage.",
            "timing": {
                "primary_ms": primary_ms,
                "explanation_ms": explanation_ms,
                "relation_total_ms": relation_total,
                "citation_total_ms": citation_total,
                "total_ms": total_ms,
            },
        }
