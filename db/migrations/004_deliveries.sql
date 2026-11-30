-- 004: what was delivered, where and when. A posting goes to each channel once, even if it is scored again.

CREATE TABLE deliveries (
    source        text        NOT NULL,
    source_job_id text        NOT NULL,
    channel       text        NOT NULL CHECK (channel IN ('sheet', 'email')),
    delivered_at  timestamptz NOT NULL DEFAULT now(),
    decision      text        NOT NULL,
    score         integer,
    note          text,                              -- e.g. 'already in the sheet' when the link was there before
    PRIMARY KEY (source, source_job_id, channel),
    FOREIGN KEY (source, source_job_id) REFERENCES jobs (source, source_job_id) ON DELETE CASCADE
);
