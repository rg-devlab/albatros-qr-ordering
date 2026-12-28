#!/usr/bin/env bash
# Run ONCE as root after the DNS A record for albatros.twitch-extensions.com exists:
#   sudo bash deploy/install-nginx.sh
# Installs the nginx vhost, obtains a Let's Encrypt certificate and switches the app to the subdomain.
set -euo pipefail
HOST=albatros.twitch-extensions.com
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_USER="$(stat -c %U "$ROOT")"
install -m 644 "$ROOT/deploy/nginx-albatros.conf" /etc/nginx/sites-available/albatros
ln -sf /etc/nginx/sites-available/albatros /etc/nginx/sites-enabled/albatros
nginx -t && systemctl reload nginx
certbot --nginx -d "$HOST" --non-interactive --agree-tos --redirect -m "${CERTBOT_EMAIL:-$(grep -m1 '^ *email' /etc/letsencrypt/cli.ini 2>/dev/null | cut -d= -f2 | tr -d ' ' || true)}" || certbot --nginx -d "$HOST" --redirect
# point the app at the new origin and retire the Cloudflare quick tunnel
sudo -u "$APP_USER" bash -lc "cd '$ROOT' && sed -i 's|^PUBLIC_URL=.*|PUBLIC_URL=https://$HOST|' apps/api/.env && pm2 restart albatros-api && (pm2 delete albatros-tunnel || true) && pm2 save"
echo "done: https://$HOST/demo"
