# AI Evaluation, Baseline Comparison, Error Analysis & Ethics

This document reports reproducible evaluation results for the **SCDS Journal Citation Verification AI**, compares a transparent lexical baseline against neural models, analyzes concrete prediction errors, and documents bias, privacy, limitations, confidence interpretation, and human-in-the-loop governance.

---

## 1. Reproducible Data Pipeline & Experimental Setup

- **Runtime**: Python `3.11.9` ($\ge 3.10$ verified via `pytest`)
- **Benchmark Script**: `services/citation-ai/evaluate_pipeline.py`
- **Controlled Benchmark Dataset**: `services/citation-ai/eval_dataset.json` (18 balanced scientific claim–evidence pairs: 6 `SUPPORT`, 6 `CONTRADICT`, 6 `NOINFO`; SHA-256 `87ff7abdce4a17eb59525e295a33a9499c5e3ffd5d1de574ad3f46c8d92ff9a8`)
- **Reproducibility Command**:
  ```powershell
  .venv-ai\Scripts\python.exe services/citation-ai/evaluate_pipeline.py
  ```
- **Reproducibility Verification**: Repeated runs produce byte-identical prediction SHA-256 digests (`baseline`: `55a57954...`, `deberta_v3`: `b0d2f0db...`, `deberta_reproducible_sample_match: true`), also verified automatically by `pytest services/citation-ai/test_data_pipeline.py`.

---

## 2. Baseline Comparison & Evaluation Metrics

### A. Controlled 18-Pair Citation Benchmark (`eval_dataset.json`)

| Model | Relation Accuracy | Macro Precision | Macro Recall | Macro-F1 | Validity Accuracy | Validity Macro-F1 | Errors |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Baseline: TF-IDF Cosine + Negation Heuristic** | 94.44% (17/18) | 0.9524 | 0.9444 | 0.9441 | 94.44% | 0.9345 | 1 |
| **Primary: DeBERTa-v3-base (MNLI + FEVER + ANLI)** | **100.00% (18/18)** | **1.0000** | **1.0000** | **1.0000** | **100.00%** | **1.0000** | **0** |

**Per-Class F1 Breakdown (Baseline vs. DeBERTa-v3)**:
- `SUPPORT`: Baseline `0.9091` (P=1.00, R=0.83) vs. DeBERTa-v3 `1.0000`
- `CONTRADICT`: Baseline `1.0000` vs. DeBERTa-v3 `1.0000`
- `NOINFO`: Baseline `0.9231` (P=0.86, R=1.00) vs. DeBERTa-v3 `1.0000`

**Confusion Matrix — Baseline (`[SUPPORT, CONTRADICT, NOINFO]`)**:
```text
             Pred SUP  Pred CON  Pred NOI
True SUP   [    5,        0,        1   ]
True CON   [    0,        6,        0   ]
True NOI   [    0,        0,        6   ]
```

**Confusion Matrix — DeBERTa-v3 (`[SUPPORT, CONTRADICT, NOINFO]`)**:
```text
             Pred SUP  Pred CON  Pred NOI
True SUP   [    6,        0,        0   ]
True CON   [    0,        6,        0   ]
True NOI   [    0,        0,        6   ]
```

### B. Extended 86-Pair Scientific Serving Regression Benchmark (Recorded)

As documented in `documentation/CITATION_AI.md` and validated in `tests/citation-dual.test.ts`:

| Serving Configuration | Accuracy (86 pairs) | Macro-F1 | NLL (Calibration) | Verdict Flips vs. FP32 |
|---|---:|---:|---:|---:|
| **A100 FP32 Reference (`Qwen3-4B + DeBERTa`)** | 73.3% (63/86) | 0.7325 | 0.55456 | — |
| **4-bit NF4 Quantized Candidate (Rejected)** | 67.4% (58/86) | 0.6516 | 0.60105 | 23 flips (failed gate) |

---

## 3. Error Analysis (Concrete Examples of Incorrect Predictions)

### Error Example 1 — Lexical Paraphrase Failure (Baseline on `sup-06`)
- **Claim**: *"Quantizing language model weights to 8-bit integers cut GPU memory usage nearly in half without major accuracy loss (Chen et al., 2025)."*
- **Source Passage**: *"Post-training 8-bit integer quantization reduced GPU VRAM footprint by 48 percent on 4-billion-parameter language models while preserving within 0.4 percentage points of FP16 benchmark accuracy."*
- **Ground Truth**: `SUPPORT` / `ACCURATE`
- **Baseline Prediction**: `NOINFO` / `NOT_ACCURATE` (confidence `93.8%`, cosine similarity `0.0624`)
- **Root Cause**: The claim paraphrases *"48 percent"* as *"nearly in half"* and *"GPU VRAM footprint"* as *"GPU memory usage"*. Bag-of-words TF-IDF cannot map numeric or semantic paraphrases, producing near-zero cosine overlap and a high-confidence false negative. DeBERTa-v3 correctly recognizes semantic entailment (`SUPPORT` / `ACCURATE`).

### Error Example 2 — Inline Citation Marker Interference (DeBERTa-v3 Live Testing)
- **Claim (raw extracted)**: *"Adaptive structured pruning reduced transformer inference latency by 41 percent on edge GPUs while maintaining full classification accuracy [1]."*
- **Observed Error (before fix)**: Raw DeBERTa-v3 NLI predicted `NOINFO` (`62.3%`) / `NOT_ACCURATE` (`63.3%`) because the literal token `[1]` does not appear in the cited source text and was treated as an unentailed hypothesis span.
- **Mitigation Implemented**: Added `_clean_claim_for_nli()` in `services/citation-ai/open_backend.py` to strip numeric (`[1]`) and author-year (`(Patel et al., 2024)`) citation markers during NLI encoding while preserving the exact original claim in the audit record. Post-fix score jumped to `SUPPORT` (`99.4%`) / `ACCURATE` (`99.4%`).

### Error Example 3 — Precision Degradation & Out-of-Distribution Scientific Nuance (86-Pair Benchmark)
- On the harder 86-pair scientific benchmark, even the FP32 model misses 23/86 pairs (`73.3%` accuracy) on cases involving:
  1. **Implicit quantitative bounds** (e.g., claims generalizing a single subgroup or dataset result to all cohorts).
  2. **Multi-hop / cross-paragraph evidence** where the supporting premise spans beyond the retrieved BM25 top-8 sentences.
  3. **Aggressive quantization** (4-bit NF4 caused 23 verdict flips and degraded Macro-F1 from `0.7325` to `0.6516`, so it was rejected by our regression gate).

---

## 4. Bias, Privacy, Limitations, Confidence Interpretation & Human Review

### Bias
- **Pretraining Domain Bias**: `DeBERTa-v3-base-mnli-fever-anli` is pretrained on English general-domain and Wikipedia/FEVER corpora; it performs strongest on clear English empirical claims and may exhibit higher uncertainty on non-English manuscripts, niche mathematical notation, or domain-specific jargon.
- **Naive Bayes Corpus Bias**: The Intro ML cluster classifier (`lib/ai-engine/ml.ts`) reflects the vocabulary balance of the 8 SCDS Research Clusters and published articles; interdisciplinary manuscripts naturally produce split probabilities across multiple clusters.

### Privacy & Data Governance
- **Local / Private Inference**: Manuscript PDFs and source passages are never sent to third-party commercial LLM APIs. PDF extraction and inference run exclusively on the journal's local/private Python service behind a 64-character bearer token (`CITATION_AI_TOKEN`).
- **Blind Review Protection**: Double-blind access controls strip reviewer identities from authors and author identities from reviewers at the tRPC API layer (`tests/security.test.ts`).
- **No Manuscript Text in Error Logs**: `job_server.py` logs only exception types and code locations, never manuscript text or credentials.

### Limitations
- **PDF Text Layer Required**: `pypdf` extracts embedded text (up to 5 MB, 100 pages, 60,000 characters); scanned image-only PDFs require external OCR first.
- **Context Window & Passage Selection**: BM25 retrieves up to 8 candidate sentences ($\le 12,000$ chars); if a crucial caveat sits in a table or figure caption outside the extracted text, the model cannot see it.
- **No Reference Identity Verification**: The model evaluates whether the *supplied passage* supports the *claim* (`source_status: "EDITOR_SUPPLIED_UNVERIFIED"`), not whether the bibliographic reference itself exists or was fabricated.

### Confidence Interpretation
- Output probabilities are **temperature-calibrated softmax scores**, not guarantees of ground truth.
- Scores below `confidence_threshold` (`0.85` for the open profile; `0.90` for the frozen profile) automatically raise `LOW_RELATION_CONFIDENCE` and/or `LOW_CITATION_CONFIDENCE` flags.
- High-confidence contradictions (`>= threshold`) raise `POSSIBLE_CONTRADICTION` and `POSSIBLE_CITATION_MISREPRESENTATION`, setting `recommended_action: "REVIEW_FLAGGED"`.

### Need for Human-in-the-Loop Editorial Review
- **AI assists; editors decide**: Citation AI verdicts and AI Lab CSP/KB outputs are strictly **decision-support signals**. They never automatically reject, accept, or modify a manuscript.
- Every editorial acceptance requires at least two independent human blind peer reviews (`tests/security.test.ts`), a written human decision letter ($\ge 50$ characters), and explicit Editor-in-Chief approval.
