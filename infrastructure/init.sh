#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<'SQL'
\getenv app_password CN_DB_PASSWORD
CREATE ROLE callnine_app LOGIN PASSWORD :'app_password';
SQL
