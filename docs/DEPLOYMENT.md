# Deployment

## Current deployment (shared Ubuntu 24.04 VPS, non-root user)

Constraints found on the server: the deploy user has no sudo, is not in the `docker` group, nginx and
certbot are root-only, the system PostgreSQL belongs to other applications, 3.7 GB RAM shared with other
apps. Therefore the app runs under **PM2** (already used for the other apps and started by systemd on boot).

| Process (PM2) | What | Port |
|---|---|---|
| `albatros-db` | PostgreSQL 16 cluster in `data/postgres` (own role, scram auth) | 127.0.0.1:5433 |
| `albatros-api` | `apps/api/dist/server.js`, NODE_ENV=production, serves API + SPA | 127.0.0.1:4100 |
| `albatros-tunnel` | Cloudflare quick tunnel → HTTPS `https://<random>.trycloudflare.com` | – |

Commands:

```bash
cd ~/projects/albatros
pm2 start deploy/ecosystem.config.cjs && pm2 save      # first start
pm2 restart albatros-api                               # after a new build
pm2 logs albatros-api --lines 100
cat data/public_url.txt                                # current public HTTPS URL
curl -s http://127.0.0.1:4100/api/health
```

Update procedure: `git pull && pnpm install && pnpm db:migrate && pnpm build && pm2 restart albatros-api`.

Backups: `deploy/backup.sh` (pg_dump custom format, keeps 14) runs daily at 04:15 from the user's
crontab; restore with `deploy/restore.sh <dump>`. Logs in `data/logs/` (PM2 logrotate is installed).

Nothing is exposed publicly except the tunnel: Postgres and the API listen on 127.0.0.1 only.

## Moving to the dedicated subdomain `albatros.twitch-extensions.com` (needs root)

1. DNS (GoDaddy): add an **A record** `albatros` → the server's IP (same IP as `api.`, `app.`, `ebs.`). Wait until `dig +short albatros.twitch-extensions.com` returns it.
2. As root, in the project directory: `sudo bash deploy/install-nginx.sh`.
   It installs `deploy/nginx-albatros.conf`, runs certbot (HTTP→HTTPS redirect), sets `PUBLIC_URL` in `apps/api/.env`,
   restarts the API and removes the `albatros-tunnel` PM2 process.
3. Check `https://albatros.twitch-extensions.com/demo` – the QR codes now point to the permanent URL.

Manual equivalent: copy the conf to `/etc/nginx/sites-available/albatros`, symlink into `sites-enabled`, `nginx -t && systemctl reload nginx`,
`certbot --nginx -d albatros.twitch-extensions.com`, then `PUBLIC_URL=https://albatros.twitch-extensions.com` in `apps/api/.env`, `pm2 restart albatros-api`, `pm2 delete albatros-tunnel && pm2 save`.

The QR codes on `/demo` and the PDF labels immediately use the new URL (the API derives it from
`PUBLIC_URL` or the forwarded host).

## Docker Compose (preferred where Docker is available)

```bash
cp apps/api/.env.example .env     # POSTGRES_PASSWORD, JWT_SECRET, PUBLIC_URL
docker compose up -d --build
docker compose run --rm seed      # demo data
```

The compose file publishes the app only on `127.0.0.1:4100` (put nginx/Caddy in front) and never
publishes PostgreSQL. The image is multi-stage, runs as a non-root user and has a health check.

## Environment variables

| Var | Purpose |
|---|---|
| `DATABASE_URL` / `TEST_DATABASE_URL` | Postgres connection (tests use the second when `NODE_ENV=test`) |
| `JWT_SECRET` | ≥32 random chars |
| `PUBLIC_URL` | Public origin for QR codes; empty = derive from request |
| `DEMO_MODE` | enables one-click demo logins and the `/demo` info endpoint |
| `TRUST_PROXY` | `true` behind nginx / tunnel |
| `UPLOAD_DIR`, `WEB_DIST` | paths (defaults fit the repo layout) |
| `PLATFORM_ADMIN_PASSWORD` | optional fixed password for the platform admin (otherwise generated) |
