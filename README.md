# ai-job-radar

A daily job-search pipeline that runs on a personal computer. It reads job postings from public APIs and RSS feeds, decides most fields with **tested rules in code**, asks a **small local LLM (qwen3:4b on Ollama)** only for what the rules can't decide, scores each posting with the same rubric, and delivers the matches to a spreadsheet and a daily email. The model choices are measured against hand-labeled evaluation sets.

> **Status: MVP, in daily use since 1 December 2026.** Stages 0–4 are done: ingestion, extraction, scoring, delivery and a one-week unattended test. Stage 5 (a final held-out evaluation and a comparison with a hosted model) is in progress. See [Roadmap](#roadmap).

## What it does

```mermaid
flowchart LR
  subgraph Sources
    WWR[We Work Remotely RSS]
    GOB[Get on Board API]
    ATS[10 company boards<br/>Greenhouse · Lever · Ashby]
  end
  WWR & GOB & ATS --> Ingest[Ingest all sources<br/>one sub-workflow per source]
  Ingest --> DB[(PostgreSQL<br/>jobs + raw records)]
  DB --> Screen{Rules decide?<br/>eligibility, role, seniority}
  Screen -- discarded --> Save[(extractions)]
  Screen -- needs reading --> LLM[qwen3:4b on Ollama<br/>schema-only JSON]
  LLM --> Score[Scoring in code<br/>same rubric]
  Score --> Save
  Save --> Deliver[Sheet rows + daily email]
```

Every day at 12:00 (Buenos Aires time) an n8n workflow:

1. **Ingests** new and edited postings. Each source is its own sub-workflow, so a failing source is logged and does not stop the others.
2. **Screens them with rules.** Remote eligibility from Argentina, non-development roles, seniority stated in the title or the source fields, and similar checks are decided in plain JavaScript with unit tests. On 7 December, for example, the rules settled 439 of 460 new or edited postings.
3. **Extracts the rest with a local model.** The model has no tools, returns only a JSON schema, and must quote the text behind each field. If the quote is missing or doesn't support the field, code sets the field to `unknown`.
4. **Scores and delivers.** Postings worth applying to or reviewing go to the tracking sheet, with no duplicates across runs, and an email summarizes the run. It is sent every day, including days with nothing new, so a missing email means a run that didn't happen.

## Results so far

Measured on two hand-labeled sets of real postings: **v1** (100 postings, used to develop the rules and prompt) and **v2** (50 held-out postings, never used for tuning). The labels were proposed by an LLM and reviewed by a person: all of v2, and in v1 every uncertain label plus a random sample of the rest. The labeling guide is in [`evals/guia-etiquetado.md`](evals/guia-etiquetado.md).

| | qwen3:4b | qwen3:8b |
|---|---|---|
| Final decision vs. the rubric (v1) | 100 / 100 | 99 / 100 |
| Final decision vs. the rubric (v2, held out) | 50 / 50 | 49 / 50 |
| Seniority, with rules (v2) | 94 % | 94 % |
| Years required, with rules (v2) | 96 % | 98 % |
| "Has an AI component", with rules (v2) | 74 % | 74 % |
| Time per posting (GTX 1660, 6 GB) | 8.8 s | 26.8 s |
| Valid JSON | 100 % | 100 % |

**Takeaways**

- With the rules in place, the 8B model adds nothing over the 4B and is about 3 times slower on this GPU, so the 4B stays ([comparison](evals/runs/2026-11-30-comparison-4b-8b.md)).
- The eligibility rules decide all of v1 and v2 and 97.5 % of other postings, with no posting wrongly marked as open to Argentina ([ADR 0007](docs/decisions/0007-elegibilidad-por-reglas.md)).
- **Weak spot:** deciding whether a role really builds AI features scores only 74 %, and a bigger model doesn't fix it. Stage 5 works on the criteria and the prompt.
- The sets contain only 8 postings worth applying to, so the decision results are indicative. The rules and prompt were tuned on v1 outputs from the 4B model, which may favor it. On v2 nothing was tuned, and the result held.

**Unattended week (1–7 December 2026).** All 4 scheduled runs with the computer on finished without errors or duplicate deliveries. When the computer is off at 12:00 there is no run, and the next one processes what is pending. That limit is documented, and a self-contained version is planned.

## Design decisions

Each decision has a short record in [`docs/decisions/`](docs/decisions/) (in Spanish):

- **The LLM extracts, code decides** ([0001](docs/decisions/0001-llm-extrae-codigo-decide.md)): scores are explainable and testable without a model.
- **Rules before the model** ([0007](docs/decisions/0007-elegibilidad-por-reglas.md), [0009](docs/decisions/0009-workflow-de-extraccion.md)): what structured source fields can answer never reaches the LLM, so it is faster and has fewer errors.
- **Quotes as evidence** ([0008](docs/decisions/0008-prompt-v3-con-citas.md)): the model must cite the text behind each field.
- **Local first, model configurable** ([0002](docs/decisions/0002-ollama-nativo-en-windows.md), [0005](docs/decisions/0005-modelo-configurable.md)): it costs nothing to run, and hosted models can be compared on the same labeled data.
- **The repo is the source of truth for workflows** ([0003](docs/decisions/0003-repo-fuente-de-verdad-workflows.md)): workflows are generated by scripts, and a test fails if the committed JSON drifts from the build output.
- **Postings are untrusted text.** The model has no tools and returns only the schema. Postings are never committed: only their source ids and the labels are.

## Stack

n8n 2.12 · Ollama (qwen3:4b) · PostgreSQL · Docker Compose · Node.js (rules, scoring, evals) · JSON Schema · Google Sheets and SMTP for delivery

## Repository layout

| Path | Contents |
|---|---|
| `workflows/` | n8n workflows (generated or exported, imported with a script) |
| `lib/` | Eligibility, role and extraction rules, scoring, and their tests |
| `prompts/`, `schemas/` | Extraction prompts and the JSON schemas the model must follow |
| `evals/` | Labeled sets (ids only), labels, the labeling guide and dated run reports |
| `scripts/` | Build, import/export/publish workflows, migrations, benchmarks and evals |
| `db/migrations/` | PostgreSQL schema |
| `config/` | Company boards to read and an example of the scoring criteria |
| `docs/` | Specification, stage plans and decision records (Spanish) |

## Run it locally

Requirements: Docker, [Ollama](https://ollama.com), Node.js 20+ and PowerShell 7.

1. `ollama pull qwen3:4b`
2. `cp .env.example .env` and fill in the passwords and the n8n encryption key.
3. `cp config/criteria.example.json config/criteria.local.json` and set your city, stack and limits.
4. `docker compose up -d`, then `./scripts/db-migrate.ps1`, then open <http://localhost:5678>.
   Without a native Ollama: `docker compose --profile ollama up -d` and set `OLLAMA_BASE_URL=http://ollama:11434`.
5. `./scripts/import-workflows.ps1` and `./scripts/publish-workflows.ps1`.
6. Smoke test: `./scripts/smoke-test.ps1 -Model qwen3:4b`. Run the sources once: `Invoke-WebRequest -Method Post http://127.0.0.1:5678/webhook/ingest-all`.

Delivery to Google Sheets and email needs your own credentials (`scripts/create-delivery-credentials.ps1`). Without them, everything up to the `extractions` table works.

Tests: `node --test lib/*.test.mjs`

The pipeline has no npm dependencies. `npm install` is needed only to evaluate a hosted model (`scripts/benchmark.mjs --provider anthropic`), which also needs `ANTHROPIC_API_KEY` in `.env` and costs money.

## Roadmap

- **Stage 5, evaluation (in progress):** a new held-out set of 50 postings that reached the model, frozen before any tuning; prompt-injection pairs; Claude Haiku 5.5 as a reference in the evaluation only, with a capped budget; a fix for the AI-component criterion tuned on v1 only.
- **Stage 6, presentation:** final README with the stage 5 results, a demo GIF and a short video.
- **Stage 7, self-contained version:** local output and notification instead of Google and email, a profile built from your own CV, and a one-command start, so anyone can try it without connecting accounts.

## Why not a general-purpose job agent?

Tools like career-ops or ai-job-search run a hosted LLM agent over job boards and your CV. This project takes a different path: a deterministic pipeline where rules decide most fields, a small local model fills the gaps, and every choice is measured against labeled data, with auditable criteria and no API cost.

## How it was built

Designed and directed by Franco Lumovich, who also reviewed the evaluation labels. Implemented with AI coding agents (Claude, Codex). Each stage follows plan → implementation → tests → evidence, recorded in `docs/plan-e*.md`.
