"""Pytest & unittest suite for Python version, data pipeline integrity, and reproducibility."""
from pathlib import Path
import sys
import unittest

from evaluate_pipeline import compute_metrics, load_dataset, run_baseline
from pdf_tools import retrieve


class DataPipelineReproducibilityTests(unittest.TestCase):
    def test_python_version_is_3_10_or_later(self):
        self.assertGreaterEqual(sys.version_info[:2], (3, 10))

    def test_evaluation_dataset_schema_and_class_balance(self):
        dataset_path = Path(__file__).with_name("eval_dataset.json")
        rows, digest = load_dataset(dataset_path)
        self.assertEqual(len(rows), 18)
        self.assertEqual(len(digest), 64)
        counts = {"SUPPORT": 0, "CONTRADICT": 0, "NOINFO": 0}
        for row in rows:
            counts[row["label"]] += 1
        self.assertEqual(counts, {"SUPPORT": 6, "CONTRADICT": 6, "NOINFO": 6})

    def test_baseline_pipeline_is_deterministic_and_reproducible(self):
        dataset_path = Path(__file__).with_name("eval_dataset.json")
        rows, _ = load_dataset(dataset_path)
        run_a = compute_metrics(run_baseline(rows))
        run_b = compute_metrics(run_baseline(rows))
        self.assertEqual(run_a["prediction_digest"], run_b["prediction_digest"])
        self.assertGreaterEqual(run_a["relation_accuracy"], 0.0)
        self.assertLessEqual(run_a["relation_accuracy"], 1.0)
        self.assertEqual(run_a["samples"], 18)

    def test_bm25_retrieval_pipeline_is_reproducible(self):
        source = (
            "Background discussion on neural network deployment across mobile hardware. "
            "Adaptive structured pruning reduced transformer inference latency by 41 percent on edge GPUs. "
            "Future work will explore mixed-precision kernels."
        )
        claim = "Adaptive structured pruning reduced transformer inference latency by 41 percent."
        r1 = retrieve(source, claim)
        r2 = retrieve(source, claim)
        self.assertEqual(r1, r2)
        self.assertGreaterEqual(len(r1["retrieved_sentences"]), 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
