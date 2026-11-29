-- 003: one row per processing of a posting by the extraction pipeline (rules + model + scoring).
--
-- A posting is processed again only when its content changes (content_hash), the pipeline version changes, or the
-- model changes. Postings discarded by the rules before the model are stored with model 'rules' and no model output.

CREATE TABLE extractions (
    id               bigserial   PRIMARY KEY,
    source           text        NOT NULL,
    source_job_id    text        NOT NULL,
    content_hash     text        NOT NULL,
    pipeline_version text        NOT NULL,          -- prompt, schema and rules version, e.g. 'v3'
    provider         text        NOT NULL,          -- 'ollama', 'rules', later 'anthropic' or 'gemini'
    model            text        NOT NULL,          -- e.g. 'qwen3:4b', or 'rules'
    created_at       timestamptz NOT NULL DEFAULT now(),
    attempts         integer     NOT NULL DEFAULT 0,
    valid            boolean     NOT NULL,           -- model output matched the schema (true for rule-only rows)
    errors           text[]      NOT NULL DEFAULT '{}',
    prompt_tokens    integer,
    output_tokens    integer,
    duration_ms      integer,
    model_output     jsonb,                          -- the model's JSON as returned
    eligibility      jsonb       NOT NULL,           -- lib/eligibility.mjs output
    final            jsonb,                          -- lib/extraction-rules.mjs output
    decision         text        NOT NULL CHECK (decision IN ('discard', 'apply', 'review', 'skip', 'error')),
    score            integer,
    discard_reason   text,
    score_breakdown  jsonb,
    FOREIGN KEY (source, source_job_id) REFERENCES jobs (source, source_job_id) ON DELETE CASCADE,
    UNIQUE (source, source_job_id, content_hash, pipeline_version, model)
);

CREATE INDEX extractions_decision_idx ON extractions (decision, score DESC);

-- Latest processing of each posting, for the daily list and the tracker sheet.
CREATE VIEW job_scores AS
SELECT DISTINCT ON (e.source, e.source_job_id)
       j.source, j.source_job_id, j.company, j.title, j.url, j.published_at, j.first_seen_at,
       e.decision, e.score, e.discard_reason, e.score_breakdown, e.final ->> 'summary_es' AS summary_es,
       e.eligibility ->> 'remote_eligibility' AS remote_eligibility, e.final ->> 'seniority' AS seniority,
       (e.final ->> 'years_required')::int AS years_required, e.model, e.pipeline_version, e.created_at AS scored_at
FROM extractions e
JOIN jobs j USING (source, source_job_id)
ORDER BY e.source, e.source_job_id, e.created_at DESC;
