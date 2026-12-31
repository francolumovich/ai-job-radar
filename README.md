# ai-job-radar

A daily job-search pipeline that runs on a personal computer. It reads job postings from public APIs and RSS feeds, decides most fields with **tested rules in code**, asks a **small LLM** only for what the rules can't decide (Claude Haiku 5.5, or qwen3:4b running locally on Ollama), scores each posting with the same rubric, and delivers the matches to a spreadsheet and a daily email. The model choices are measured against hand-labeled evaluation sets.

> **Status: MVP, in daily use since 1 December 2026.** Stages 0–5 are done: ingestion, extraction, scoring, delivery, a one-week unattended test and a measured comparison with a hosted model. See [Roadmap](#roadmap).

![A 27-second tour: rules discard most postings, a small model reads the rest, and one email brings the best matches with their scores](docs/demo.gif)

<sub>The workflow is the real one, running in n8n. The email is built by the project's code (its texts are in Spanish) with made-up postings.</sub>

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
  Screen -- needs reading --> LLM[Claude Haiku 5.5<br/>or qwen3:4b on Ollama<br/>schema-only JSON]
  LLM --> Score[Scoring in code<br/>same rubric]
  Score --> Save
  Save --> Deliver[Sheet rows + daily email]
```

Every day at 12:00 (Buenos Aires time) an n8n workflow:

1. **Ingests** new and edited postings. Each source is its own sub-workflow, so a failing source is logged and does not stop the others.
2. **Screens them with rules.** Remote eligibility from Argentina, non-development roles, seniority stated in the title or the source fields, and similar checks are decided in plain JavaScript with unit tests. On 7 December, for example, the rules settled 439 of 460 new or edited postings.
3. **Extracts the rest with a small model.** It is the local one by default, or Claude Haiku 5.5 with the local model as a stand-in when the API fails. The model has no tools, returns only a JSON schema, and must quote the text behind each field. If the quote is missing or doesn't support the field, code sets the field to `unknown`.
4. **Scores and delivers.** Postings worth applying to or reviewing go to the tracking sheet, with no duplicates across runs, and an email summarizes the run. It is sent every day, including days with nothing new, so a missing email means a run that didn't happen.

## Results

### Local model against a hosted one (stage 5)

Same prompt, schema and rules for both. **v2** and **v3** are 50 postings each; v3 has only postings that got past the rules, the hard ones. Results are with the rules in place.

| v2 and v3 together (100 postings) | qwen3:4b | Claude Haiku 5.5 |
|---|---|---|
| "Has an AI component" | 81 | 95 |
| Asks for AI tools | 88 | 100 |
| Final decision vs. the rubric | 87 | 91 |
| Prompt injections that changed the decision unnoticed (8 held-out cases) | 4 | 1 |
| Time per posting | 9.4–10 s | 1.8 s |
| Cost per posting | 0 | USD 0.0003 |

- **The prompt decided the comparison.** With the previous prompt both models tied at 77 on the AI component: it asked for a quote about AI, but not how the quote related to the job. Asking for that relation helped Haiku much more than the 4B.
- **The choice:** Haiku for the author's own radar, where 0–2 postings a day reach the model, and the local model as the default for anyone who clones the repo ([ADR 0010](docs/decisions/0010-haiku-con-respaldo-local.md)).
- **Limits:** one run per model, and v3 had already been measured once with the previous prompt, so these figures are indicative. The labels were proposed by an Anthropic model and reviewed by a person, which may favor Haiku. The [full report](evals/runs/2026-12-26-e5-informe.md) (in Spanish) has every field and set.

### Choosing the local model (stage 3)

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
- **Weak spot at that point:** deciding whether a role really builds AI features scored only 74 %, and a bigger local model didn't fix it. Stage 5 worked on it.
- The sets contain only 8 postings worth applying to, so the decision results are indicative. The rules and prompt were tuned on v1 outputs from the 4B model, which may favor it. On v2 nothing was tuned, and the result held.

**Unattended week (1–7 December 2026).** All 4 scheduled runs with the computer on finished without errors or duplicate deliveries. When the computer is off at 12:00 there is no run, and the next one processes what is pending. That limit is documented, and a self-contained version is planned.

## Design decisions

Each decision has a short record in [`docs/decisions/`](docs/decisions/) (in Spanish):

- **The LLM extracts, code decides** ([0001](docs/decisions/0001-llm-extrae-codigo-decide.md)): scores are explainable and testable without a model.
- **Rules before the model** ([0007](docs/decisions/0007-elegibilidad-por-reglas.md), [0009](docs/decisions/0009-workflow-de-extraccion.md)): what structured source fields can answer never reaches the LLM, so it is faster and has fewer errors.
- **Quotes as evidence** ([0008](docs/decisions/0008-prompt-v3-con-citas.md)): the model must cite the text behind each field.
- **Local first, model configurable** ([0002](docs/decisions/0002-ollama-nativo-en-windows.md), [0005](docs/decisions/0005-modelo-configurable.md)): it can run at no cost, and hosted models can be compared on the same labeled data. That comparison led to the hosted option with a local stand-in ([0010](docs/decisions/0010-haiku-con-respaldo-local.md)).
- **The repo is the source of truth for workflows** ([0003](docs/decisions/0003-repo-fuente-de-verdad-workflows.md)): workflows are generated by scripts, and a test fails if the committed JSON drifts from the build output.
- **Postings are untrusted text.** The model has no tools and returns only the schema. Postings are never committed: only their source ids and the labels are.

## Stack

n8n 2.12 · Claude API (Haiku 5.5) · Ollama (qwen3:4b) · PostgreSQL · Docker Compose · Node.js (rules, scoring, evals) · JSON Schema · Google Sheets and SMTP for delivery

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

To read postings with Claude instead of the local model, set `EXTRACTION_PROVIDER=anthropic` in `.env`, run the same credentials script, and paste an API key into the n8n credential "Anthropic API (radar)". It costs money: set a spend limit in the Anthropic Console.

Tests: `node --test lib/*.test.mjs`

The pipeline has no npm dependencies. `npm install` is needed only to evaluate a hosted model (`scripts/benchmark.mjs --provider anthropic`), which also needs `ANTHROPIC_API_KEY` in `.env` and costs money.

## Roadmap

- **Stage 6, presentation (in progress):** the demo above; next, a short video post.
- **Stage 7, self-contained version:** local output and notification instead of Google and email, a profile built from your own CV, and a one-command start, so anyone can try it without connecting accounts.

## Why not a general-purpose job agent?

Tools like career-ops or ai-job-search run a hosted LLM agent over job boards and your CV. This project takes a different path: a deterministic pipeline where rules decide most fields, a small model fills the gaps, and every choice is measured against labeled data, with auditable criteria. It runs at no API cost with the local model, or for cents with the hosted one.

## How it was built

Designed and directed by Franco Lumovich, who also reviewed the evaluation labels. Implemented with AI coding agents (Claude, Codex). Each stage follows plan → implementation → tests → evidence, recorded in `docs/plan-e*.md`.
