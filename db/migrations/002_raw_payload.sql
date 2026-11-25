-- 002: keep the original API record of each posting and detect edits.
--
-- raw_payload         the source's record as received (JSON from the APIs, the parsed RSS tags for
--                     We Work Remotely). Lets rules read structured fields and lets us re-normalize later
--                     without calling the source again.
-- content_hash        hash of the normalized content (not of raw_payload, which carries volatile fields
--                     such as Greenhouse's updated_at). Changes only when the posting text changes.
-- content_changed_at  when the content last changed after the first sighting; null if it never changed.

CREATE FUNCTION job_content_hash(
    company text, title text, location_raw text, job_type text, salary_raw text, tags text[], description text
) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN md5(concat_ws(E'\x1f',
    coalesce(company, ''), coalesce(title, ''), coalesce(location_raw, ''), coalesce(job_type, ''),
    coalesce(salary_raw, ''), array_to_string(coalesce(tags, '{}'), E'\x1e'), coalesce(description, '')));

ALTER TABLE jobs
    ADD COLUMN raw_payload        jsonb,
    ADD COLUMN content_hash       text,
    ADD COLUMN content_changed_at timestamptz;

-- Existing rows get their hash now, so the next run does not report all of them as changed.
UPDATE jobs SET content_hash = job_content_hash(company, title, location_raw, job_type, salary_raw, tags, description);

ALTER TABLE jobs ALTER COLUMN content_hash SET NOT NULL;

ALTER TABLE ingest_runs ADD COLUMN changed integer;
