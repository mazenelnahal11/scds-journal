---
title: SCDS Citation AI Service
emoji: 🔬
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# SCDS Journal — Free Citation AI Microservice

This Hugging Face Docker Space hosts the **SCDS Journal Citation Evidence Verification Service** on the **Free CPU Basic tier (2 vCPU, 16 GB RAM, \$0/month)**.

## Required Space Secret
In your Space **Settings → Variables and secrets**, add:
- `CITATION_AI_TOKEN`: a random 32+ character printable ASCII bearer token (must match `CITATION_AI_TOKEN` in your Vercel/Render web app).

## Endpoints
- `GET /health` — Readiness, active `artifact_id`, and runtime info
- `POST /v2/citation/jobs` — Queue a dual-head citation verification job (Bearer auth)
- `GET /v2/citation/jobs/{job_id}` — Poll job status & Schema v2 result (Bearer auth)
- `POST /v2/documents/extract` — Extract manuscript/source PDF text & citation contexts (Bearer auth)
- `POST /v2/documents/retrieve` — BM25 candidate sentence retrieval (Bearer auth)
