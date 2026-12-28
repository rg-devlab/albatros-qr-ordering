#!/usr/bin/env bash
# Daily logical backup of the Albatros database (keeps the last 14 dumps).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/data/backups"; mkdir -p "$OUT"
export PGPASSWORD="$(cat "$ROOT/data/pg_password.txt")"
/usr/lib/postgresql/16/bin/pg_dump -h 127.0.0.1 -p 5433 -U albatros -d albatros -Fc -f "$OUT/albatros-$(date +%Y%m%d-%H%M%S).dump"
ls -1t "$OUT"/albatros-*.dump | tail -n +15 | xargs -r rm -f
echo "backup ok: $(ls -1t "$OUT"/albatros-*.dump | head -1)"
