#!/bin/sh
set -eu

python3 sqlite/test_sqlite.py
PATH=/opt/homebrew/opt/postgresql@16/bin:$PATH python3 postgres/test_postgres.py
WRANGLER_LOG_PATH=/private/tmp/chez-nours-wrangler.log python3 d1/test_d1.py
