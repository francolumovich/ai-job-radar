# ai-job-radar

> Work in progress. Stages 0–3 are done: daily ingestion from We Work Remotely, Get on Board and 10 company boards (Greenhouse, Lever, Ashby) into PostgreSQL, and an n8n extraction workflow that decides eligibility, role and seniority with tested rules, asks a local model (qwen3:4b on Ollama) only for the rest, and scores each posting. Next: stage 4, the daily schedule and the tracker sheet.

A daily job-search pipeline: it reads job postings from public APIs and RSS feeds, uses a **locally hosted LLM (Ollama)** to extract structured fields, scores them with **plain rules in code**, and delivers the matches to a spreadsheet and a daily email. Every model is measured against a hand-labeled evaluation set.

## Why it is built this way

- **One package per source** ([ADR 0004](docs/decisions/0004-fuentes-como-subworkflows.md)): a failing source is recorded and does not stop the others.
- **The LLM extracts, the code decides** ([ADR 0001](docs/decisions/0001-llm-extrae-codigo-decide.md)): scores are explainable and testable without a model.
- **Local first** ([ADR 0002](docs/decisions/0002-ollama-nativo-en-windows.md)): if a small local model performs well on the evals, larger models can be compared on cost and quality with the same data.
- **Job postings are untrusted text:** the model has no tools, returns only the schema, and the eval set includes prompt-injection cases.

## Stack

n8n · Ollama · PostgreSQL · Docker Compose · JSON Schema

## Run it locally

1. Install [Ollama](https://ollama.com) and pull the models set in `.env` (`ollama pull qwen3:4b`).
2. `cp .env.example .env` and fill in the passwords and the n8n encryption key.
3. `docker compose up -d`, apply the database migrations with `./scripts/db-migrate.ps1`, and open <http://localhost:5678>.
   Without a native Ollama: `docker compose --profile ollama up -d` and set `OLLAMA_BASE_URL=http://ollama:11434`.
4. Smoke test (PowerShell 7): `./scripts/smoke-test.ps1 -Model qwen3:4b`.

## Working with workflows

The repo is the source of truth ([ADR 0003](docs/decisions/0003-repo-fuente-de-verdad-workflows.md)):

- After editing in the n8n UI: `./scripts/export-workflows.ps1`, review the diff, commit.
- After changing `workflows/*.json`: `./scripts/import-workflows.ps1`, then check the workflow in the UI.
- Production workflows (the orchestrator and its sub-workflows) must be published: `./scripts/publish-workflows.ps1`.
- Run all sources locally: `Invoke-WebRequest -Method Post http://127.0.0.1:5678/webhook/ingest-all` and check `ingest_runs`.

## Docs

- [MVP specification (Spanish)](docs/especificacion-mvp.md)
- [Architecture decisions](docs/decisions/)

## How it was built

Designed and directed by Franco Lumovich, implemented with AI coding agents (Claude, Codex). Each stage follows plan → implementation → tests → evidence.
