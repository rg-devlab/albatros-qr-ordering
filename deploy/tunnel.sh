#!/usr/bin/env bash
# Cloudflare "quick tunnel": free HTTPS URL (random *.trycloudflare.com) for the demo.
# The current public URL is written to data/public_url.txt so it can be read by scripts/docs.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[[ -f "$ROOT/data/tunnel.env" ]] && source "$ROOT/data/tunnel.env"   # optional: CLOUDFLARED_BIN=/path/to/cloudflared
CF="${CLOUDFLARED_BIN:-cloudflared}"
TARGET="${TUNNEL_TARGET:-http://127.0.0.1:4100}"
exec "$CF" tunnel --no-autoupdate --url "$TARGET" --protocol http2 2>&1 | while IFS= read -r line; do
  printf '%s\n' "$line"
  if [[ "$line" =~ (https://[a-z0-9-]+\.trycloudflare\.com) ]]; then
    printf '%s\n' "${BASH_REMATCH[1]}" > "$ROOT/data/public_url.txt"
  fi
done
