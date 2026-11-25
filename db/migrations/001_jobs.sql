-- 001: normalized job postings and ingestion runs.

CREATE TABLE jobs (
    source          text        NOT NULL,
    source_job_id   text        NOT NULL,
    company         text,
    title           text        NOT NULL,
    url             text        NOT NULL,
    url_normalized  text        NOT NULL,
    published_at    timestamptz,
    location_raw    text,
    job_type        text,
    salary_raw      text,
    tags            text[]      NOT NULL DEFAULT '{}',
    description     text,
    first_seen_at   timestamptz NOT NULL DEFAULT now(),
    last_seen_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (source, source_job_id)
);

-- Non-unique on purpose: cross-source duplicates are resolved in stage 2.
CREATE INDEX jobs_url_normalized_idx ON jobs (url_normalized);
CREATE INDEX jobs_published_at_idx ON jobs (published_at DESC);

CREATE TABLE ingest_runs (
    id            bigserial   PRIMARY KEY,
    source        text        NOT NULL,
    started_at    timestamptz NOT NULL DEFAULT now(),
    finished_at   timestamptz,
    fetched       integer,
    inserted      integer,
    already_seen  integer,
    status        text        NOT NULL CHECK (status IN ('success', 'error')),
    error         text
);
