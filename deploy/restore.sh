#!/usr/bin/env bash
# Restore a dump produced by backup.sh:  deploy/restore.sh data/backups/albatros-YYYYmmdd-HHMMSS.dump
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DUMP="${1:?usage: restore.sh <file.dump>}"
export PGPASSWORD="$(cat "$ROOT/data/pg_password.txt")"
pm2 stop albatros-api >/dev/null
/usr/lib/postgresql/16/bin/pg_restore -h 127.0.0.1 -p 5433 -U albatros -d albatros --clean --if-exists --no-owner "$DUMP"
pm2 start albatros-api >/dev/null
echo "restored $DUMP"
