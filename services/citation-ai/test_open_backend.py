"""Unit tests for the open-weights Schema v2 Citation AI backend."""
import hashlib
import json
from pathlib import Path
import unittest
from open_backend import OpenCitationService, split_fragments, utf16_offset


class FakeOpenCitationService(OpenCitationService):
    """Deterministic stub bypassing HuggingFace weight downloads for unit tests."""

    def __init__(self, manifest):
        self.manifest = manifest
        self.device = "cpu"
        self.model_name = "synthetic-nli"

    def _raw_nli_logits(self, claim, evidence):
        low = evidence.lower()
        if "omitted" in low:
            return [0.0, 0.0, 2.0]
        if "contradicts" in low or "failed" in low:
            return [-2.0, 3.5, -1.0]
        if "reduces" in low or "improved" in low:
            return [3.5, -2.0, -1.0]
        return [-0.5, -0.5, 2.5]


class OpenBackendTests(unittest.TestCase):
    def setUp(self):
        self.manifest = json.loads(
            Path(__file__).with_name("open_manifest.json").read_text(encoding="utf-8")
        )
        self.service = FakeOpenCitationService(self.manifest)

    def test_open_manifest_artifact_id_is_canonical(self):
        unsigned = {k: v for k, v in self.manifest.items() if k != "artifact_id"}
        raw = json.dumps(unsigned, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), self.manifest["artifact_id"])

    def test_utf16_offsets_and_fragments(self):
        text = "First sentence with emoji \U0001f9ea here. Second sentence follows cleanly."
        spans = split_fragments(text)
        self.assertEqual(len(spans), 2)
        for start, end in spans:
            u_start = utf16_offset(text, start)
            u_end = utf16_offset(text, end)
            self.assertGreater(u_end, u_start)
            # Emoji takes 2 UTF-16 code units
        self.assertEqual(utf16_offset(text, spans[1][0]), len(text[: spans[1][0]].encode("utf-16-le")) // 2)

    def test_assess_supporting_with_explanations(self):
        claim = "Method X significantly reduces latency on edge devices."
        evidence = (
            "Background context about edge inference benchmarks across hardware. "
            "Our experiments confirm that Method X reduces latency by 42% on edge devices. "
            "Additional appendix details describe power measurements."
        )
        res = self.service.assess(claim, evidence, explain=True, request_id="req-support-1")
        self.assertEqual(res["schema_version"], "2")
        self.assertEqual(res["artifact_id"], self.manifest["artifact_id"])
        self.assertEqual(res["relation"]["verdict"], "SUPPORT")
        self.assertEqual(res["citation_validity"]["verdict"], "ACCURATE")
        self.assertEqual(res["recommended_action"], "EDITOR_REVIEW")
        self.assertEqual(res["explanation"]["method"], "leave_one_fragment_group_out_with_empty_marker")
        self.assertGreaterEqual(len(res["explanation"]["citation_influential_spans"]), 1)
        for span in res["explanation"]["citation_deletion_measurements"]:
            self.assertAlmostEqual(sum(span["omitted_probabilities"]), 1.0, places=6)

    def test_assess_contradicting_sets_flags(self):
        claim = "Method X significantly reduces latency on edge devices."
        evidence = (
            "Controlled trials evaluated Method X on edge devices under realistic loads. "
            "Results failed to show any reduction and instead contradicts prior latency claims."
        )
        res = self.service.assess(claim, evidence, explain=False, request_id="req-contra-1")
        self.assertEqual(res["relation"]["verdict"], "CONTRADICT")
        self.assertEqual(res["citation_validity"]["verdict"], "NOT_ACCURATE")
        self.assertIn("POSSIBLE_CONTRADICTION", res["flags"])
        self.assertIn("POSSIBLE_CITATION_MISREPRESENTATION", res["flags"])
        self.assertEqual(res["recommended_action"], "REVIEW_FLAGGED")
        self.assertEqual(res["explanation"]["method"], "not_requested")


if __name__ == "__main__":
    unittest.main(verbosity=2)
