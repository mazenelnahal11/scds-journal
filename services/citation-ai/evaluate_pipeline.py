"""Reproducible Data & Evaluation Pipeline for SCDS Citation Verification AI.

Compares:
  1. Baseline: Deterministic TF-IDF Cosine Similarity + Negation Heuristic
  2. Primary Model: DeBERTa-v3-base-mnli-fever-anli (OpenCitationService)

Computes Accuracy, Macro-F1, Precision, Recall, Confusion Matrix,
reproducibility digest, and concrete Error Analysis examples.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from typing import Any

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support
from sklearn.metrics.pairwise import cosine_similarity

LABELS = ["SUPPORT", "CONTRADICT", "NOINFO"]
VALIDITY_LABELS = ["NOT_ACCURATE", "ACCURATE"]
NEGATION_CUES = re.compile(
    r"\b(failed|contrary|vulnerable|no measurable|degraded|higher cold-start|surpassed|hallucinating|instead increased|not|never)\b",
    re.I,
)
CITATION_MARKER_RE = re.compile(
    r"\s*(?:\[(?:\d+[\s,;–-]*)+\]|\([A-Z][^()\n]{1,100}\b(?:19|20)\d{2}[a-z]?[^()\n]{0,40}\))"
)


def load_dataset(path: Path) -> tuple[list[dict[str, Any]], str]:
    raw = path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    rows = json.loads(raw.decode("utf-8"))
    if not isinstance(rows, list) or len(rows) < 6:
        raise ValueError("Evaluation dataset must be a non-empty list.")
    for row in rows:
        for key in ("id", "claim", "evidence", "label", "validity"):
            if not isinstance(row.get(key), str) or not row[key].strip():
                raise ValueError(f"Invalid dataset row: missing {key}")
        if row["label"] not in LABELS or row["validity"] not in VALIDITY_LABELS:
            raise ValueError(f"Invalid label in row {row['id']}")
    return rows, digest


def run_baseline(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Transparent TF-IDF cosine-similarity + negation lexical baseline."""
    predictions: list[dict[str, Any]] = []
    for row in rows:
        claim = CITATION_MARKER_RE.sub("", row["claim"]).strip()
        evidence = row["evidence"].strip()
        vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
        mat = vec.fit_transform([claim, evidence])
        sim = float(cosine_similarity(mat[0:1], mat[1:2])[0][0])
        has_neg = bool(NEGATION_CUES.search(evidence)) and not bool(NEGATION_CUES.search(claim))

        if sim < 0.18:
            pred_label = "NOINFO"
            pred_validity = "NOT_ACCURATE"
            conf = round(max(0.5, 1.0 - sim), 4)
        elif has_neg:
            pred_label = "CONTRADICT"
            pred_validity = "NOT_ACCURATE"
            conf = round(min(0.95, 0.55 + sim), 4)
        else:
            pred_label = "SUPPORT"
            pred_validity = "ACCURATE"
            conf = round(min(0.95, 0.50 + sim), 4)

        predictions.append(
            {
                "id": row["id"],
                "true_label": row["label"],
                "pred_label": pred_label,
                "true_validity": row["validity"],
                "pred_validity": pred_validity,
                "confidence": conf,
                "cosine_similarity": round(sim, 4),
            }
        )
    return predictions


def run_deberta(rows: list[dict[str, Any]], cache_dir: Path | None = None) -> list[dict[str, Any]]:
    """Run live OpenCitationService (DeBERTa-v3-base-mnli-fever-anli)."""
    if cache_dir is not None:
        os.environ["CITATION_MODEL_CACHE"] = str(cache_dir)
        os.environ["HF_HOME"] = str(cache_dir)
        os.environ["HF_HUB_CACHE"] = str(cache_dir)
    manifest = json.loads(Path(__file__).with_name("open_manifest.json").read_text(encoding="utf-8"))
    from open_backend import OpenCitationService

    service = OpenCitationService(manifest, device="cpu")
    predictions: list[dict[str, Any]] = []
    for row in rows:
        out = service.assess(row["claim"], row["evidence"], explain=False, request_id=f"eval-{row['id']}")
        predictions.append(
            {
                "id": row["id"],
                "true_label": row["label"],
                "pred_label": out["relation"]["verdict"],
                "true_validity": row["validity"],
                "pred_validity": out["citation_validity"]["verdict"],
                "confidence": round(float(out["relation"]["confidence"]), 4),
                "validity_confidence": round(float(out["citation_validity"]["confidence"]), 4),
                "probabilities": {k: round(float(v), 4) for k, v in out["relation"]["probabilities"].items()},
                "flags": out["flags"],
            }
        )
    return predictions


def compute_metrics(predictions: list[dict[str, Any]]) -> dict[str, Any]:
    y_true = [p["true_label"] for p in predictions]
    y_pred = [p["pred_label"] for p in predictions]
    v_true = [p["true_validity"] for p in predictions]
    v_pred = [p["pred_validity"] for p in predictions]

    acc = float(accuracy_score(y_true, y_pred))
    prec, rec, f1, _ = precision_recall_fscore_support(y_true, y_pred, labels=LABELS, average="macro", zero_division=0)
    per_p, per_r, per_f1, per_sup = precision_recall_fscore_support(y_true, y_pred, labels=LABELS, average=None, zero_division=0)
    cm = confusion_matrix(y_true, y_pred, labels=LABELS).tolist()

    v_acc = float(accuracy_score(v_true, v_pred))
    _, _, v_f1, _ = precision_recall_fscore_support(v_true, v_pred, labels=VALIDITY_LABELS, average="macro", zero_division=0)

    errors = [p for p in predictions if p["true_label"] != p["pred_label"] or p["true_validity"] != p["pred_validity"]]
    pred_digest = hashlib.sha256(
        json.dumps(predictions, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()

    return {
        "samples": len(predictions),
        "relation_accuracy": round(acc, 4),
        "relation_macro_precision": round(float(prec), 4),
        "relation_macro_recall": round(float(rec), 4),
        "relation_macro_f1": round(float(f1), 4),
        "per_class": {
            label: {
                "precision": round(float(per_p[i]), 4),
                "recall": round(float(per_r[i]), 4),
                "f1": round(float(per_f1[i]), 4),
                "support": int(per_sup[i]),
            }
            for i, label in enumerate(LABELS)
        },
        "confusion_matrix_labels": LABELS,
        "confusion_matrix": cm,
        "validity_accuracy": round(v_acc, 4),
        "validity_macro_f1": round(float(v_f1), 4),
        "error_count": len(errors),
        "errors": errors,
        "prediction_digest": pred_digest,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run reproducible SCDS Citation AI evaluation pipeline.")
    parser.add_argument("--dataset", default=str(Path(__file__).with_name("eval_dataset.json")))
    parser.add_argument("--output", default=str(Path(__file__).with_name("eval_results.json")))
    parser.add_argument("--baseline-only", action="store_true")
    args = parser.parse_args()

    rows, dataset_sha256 = load_dataset(Path(args.dataset))
    baseline_preds = run_baseline(rows)
    baseline_preds_repeat = run_baseline(rows)
    baseline_metrics = compute_metrics(baseline_preds)
    baseline_repeat_metrics = compute_metrics(baseline_preds_repeat)
    if baseline_metrics["prediction_digest"] != baseline_repeat_metrics["prediction_digest"]:
        raise RuntimeError("Baseline pipeline is not reproducible!")

    report: dict[str, Any] = {
        "python_version": sys.version.split()[0],
        "dataset_path": Path(args.dataset).name,
        "dataset_sha256": dataset_sha256,
        "dataset_size": len(rows),
        "reproducible": True,
        "baseline_tfidf_cosine": baseline_metrics,
    }

    if not args.baseline_only:
        cache_dir = Path(__file__).resolve().parents[2] / ".citation-ai" / "model-cache"
        deberta_preds = run_deberta(rows, cache_dir=cache_dir if cache_dir.exists() else None)
        deberta_metrics = compute_metrics(deberta_preds)
        # Reproducibility check on first sample
        check_repeat = run_deberta(rows[:1], cache_dir=cache_dir if cache_dir.exists() else None)[0]
        report["deberta_v3_nli_fever"] = deberta_metrics
        report["deberta_reproducible_sample_match"] = check_repeat == deberta_preds[0]

    Path(args.output).write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
