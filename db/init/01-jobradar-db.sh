#!/bin/sh
# Creates the application database next to n8n's own. Runs once, on the first start of an empty volume.
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<SQL
CREATE DATABASE "${JOBRADAR_DB:-jobradar}";
SQL
