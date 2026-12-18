# Local journal and citation AI

## Presentation and live modes

The journal presents citation auditing as a **research concept**, grounded in the accompanying paper. The public `/research` page and editorial concept card explain the proposed workflow and the roles of Qwen and DeBERTa. The presentation runs independently of GPU inference.

`CITATION_AI_MODE=concept` is the presentation default. Set up the verified bundle to activate `CITATION_AI_MODE=live` and open the Citation Evidence Checks panel inside an editor's manuscript page. The Windows launcher starts the journal, the mail worker, and, in live mode, the configured private model service.

See [TEST_CASES.md](../TEST_CASES.md) for the current test commands and presentation walkthrough. The sections below document the retained inference implementation and its earlier hardware experiments.

The editor workflow connects the frozen seed-42, epoch-3 Qwen3-4B citation adapter to the original DeBERTa evidence-relation model. The RTX 4060 serving profile uses 8-bit Qwen weights on CUDA and the relation model on CPU. The active descriptor is `services/citation-ai/model_manifest.json`; its artifact ID includes hashes of serving code and identifies this precision configuration separately from the FP32 research artifact.

## Start this installation

From PowerShell in `C:\SCDS Journal\scds-journal`:

```powershell
npm run local:start
```

Open <http://127.0.0.1:3000>. Local editor, author and reviewer credentials are in `.local-data/local-accounts.json`. The local profile uses SQLite, signed filesystem PDF storage and email files in `.local-data/mail`. `npm run local:stop` stops the journal, mail worker and AI worker. `npm run ai:status` checks the service identity and readiness. Model loading appears as a loading state in the editor panel.

The launchers keep process IDs and process start times, run background windows hidden, and write logs beneath `.local-data` and `.citation-ai/state`. Keep these private folders and `.env.local` private. Their paths are excluded from Git.

## Editor workflow

1. Open a submission in the editorial dashboard and find **Citation evidence checks**.
2. Choose **Read this manuscript’s citations**, then select a detected context. Editors can also upload a manuscript PDF or enter the claim directly.
3. Upload the cited source PDF. BM25 retrieves candidate source sentences for the selected claim. Review the source title and passage, or enter the passage and source metadata directly.
4. Choose **Check claim against source**. A persistent single-worker queue processes the assessment; the page polls progress and saves the validated result against the current manuscript version.
5. The result reports binary citation accuracy and the separate support/contradiction/insufficient-evidence relation. The submission summary counts checked pairs, citation issues, contradictions, insufficient evidence and uncertainty flags.
6. Choose **Analyze influential source text** for omission effects and source excerpts scored on their own. Each displayed excerpt preserves exact UTF-16 quotation offsets. **Export citation report** downloads the current submission’s scores, source text, provenance and measurements as JSON.

The uploaded source PDF’s SHA-256 is retained with retrieved evidence. Editing the evidence clears that PDF provenance. Editors select the cited document; the source selection workflow uses uploaded PDFs. Editorial decisions remain editor actions.

PDF processing accepts text PDFs up to 5 MB, reads up to 100 pages and extracts up to 60,000 characters. It detects numeric and author-year citation contexts. Retrieval returns up to eight source sentences within the 12,000-character evidence limit. Scanned PDFs require a text layer. The model input budget is 4,096 tokens, including the fixed prompt. Explanation requests evaluate up to eight contiguous fragment groups, their omission effects, and their standalone citation scores.

## Fresh setup

Use Node 20 or later, Python 3.13, an NVIDIA CUDA-capable GPU and persistent model storage. On this installation, the pinned public backbones occupy approximately 9 GB. CUDA libraries, caches and Windows virtual memory also require disk space. The 8-bit configuration loads approximately 4.5 GB into GPU memory; inference memory and regression results are recorded separately in the integration receipts.

```powershell
npm install
npm run local:setup
python -m venv .venv-ai
.venv-ai\Scripts\python -m pip install torch==2.8.0 --index-url https://download.pytorch.org/whl/cu126
.venv-ai\Scripts\python -m pip install -r services/citation-ai/requirements-4060.txt
.venv-ai\Scripts\python services/citation-ai/configure.py --bundle "PATH\Instruction_Citation_Service_Frozen_FP32.zip" --cache "PATH\model-cache"
npm run build
npm run local:start
```

`configure.py` verifies the frozen parent bundle and the active serving files, creates a private bearer token, and enables live use in `.env.local`. The public model revisions and original adapters remain pinned. `run_local.py` sets a writable temporary directory. The configured Python executable and cache persist in `.citation-ai/config.json`. Run the configurator again after moving the bundle or Python environment.

Build with the AI worker stopped on a 16 GB Windows machine to reduce peak host-memory demand. Windows paging capacity must accommodate model loading, inference, the web process and other running applications. Startup and inference errors appear in the private service logs; code-location diagnostics exclude manuscript text.

## Queue, integrity and access

`GET /health` reports readiness, active artifact and runtime memory. Authenticated endpoints provide `POST /v2/citation/jobs`, `GET /v2/citation/jobs/{id}`, PDF extraction and retrieval. The synchronous `/v2/citation/check` endpoint remains available for compatible clients. The journal keeps the bearer token on the server.

Jobs are idempotent for the same artifact and request, survive worker restarts, and permit retry after failure. Terminal jobs expire after 24 hours during new submissions. The queue accepts up to 32 pending/running jobs. Health and queue endpoints use loopback by default.

The journal enforces editor access, coauthor-conflict checks and current-manuscript guards before queueing and saving. It validates model identity, normalized probabilities, temperatures, source hashes, uncertainty flags, literal quotes, deletion arithmetic and explanation rankings. Explanation upgrades count as the latest assessment of the same pair. Historical FP32/BF16 and relation-only records retain their original identities.

## Verification and measured profiles

```powershell
npm run check
node --env-file=.env.local --import tsx --test tests/local-journal.integration.test.ts
python -m unittest discover -s services/citation-ai -p "test_*.py"
```

The local integration test exercises manuscript upload, independent blind reviews, editorial acceptance, publication and duplicate prevention using isolated fixtures. It cleans up its own test records. SQL Server integration tests use their explicitly configured disposable test database.

The original A100 FP32 engineering diagnostic scored 63/86 pairs (73.3%), macro-F1 0.7325 and NLL 0.55456. A tested 4-bit NF4 candidate scored 58/86, macro-F1 0.6516 and NLL 0.60105, with 23 verdict changes; it failed the precision regression gate. The active 8-bit candidate has its own regression gate, pending completion of the hardware run. These inspected engineering cases measure serving regression; the manuscript’s controlled evaluation retains its original artifacts and results.

Backbone licenses: Qwen3-4B-Instruct-2507 Apache 2.0; MoritzLaurer DeBERTa NLI backbone MIT. Original adapter notices, pinned revisions and training provenance remain in the verified frozen bundle.
