# PROJECT_STATUS – Albatros ordering platform

_Last updated: 2026-12-28_

## Status: **demo complete and deployed**

| Area | Status |
|---|---|
| Monorepo, shared schemas, DB schema + migration | done |
| Seed: demo tenant, 20 tables, 10 terrace tables, 60 sunbeds, 20 umbrellas, 4 VIP, 63 products, 30 days of history | done |
| Customer app (menu, cart, checkout, simulated payments, tracking, service requests, reorder, offline banner) | done |
| Staff app (board, Bar/Kitchen stations, delivery, requests, detail with all actions, audible alerts) | done |
| Restaurant admin (KPIs + charts, menu + images, per-zone availability, locations/zones, QR PNG + PDF labels, staff, settings, emergency stop, activity log) | done |
| Platform owner (tenants, commission %, trial, GMV, settlements, commission report + CSV, demo reset, audit) | done |
| Presentation page `/demo` with QR codes to the deployed HTTPS URL | done |
| Security (hashing, RBAC, tenant isolation, server-side prices, idempotency, rate limit, socket auth, audit, upload validation) | done |
| Automated tests: 23 API integration tests + 3 Playwright e2e flows | done, all passing |
| Deployment: PM2 (Postgres + API + HTTPS tunnel), backups, health checks, logs | done |
| Docker Compose + Dockerfile + nginx snippet | done (documented alternative; Docker not usable by the deploy user on this VPS) |
| Dedicated subdomain `albatros.twitch-extensions.com` | **waiting for owner** – DNS A record (GoDaddy) + `sudo bash deploy/install-nginx.sh`; everything else is prepared |
| Public repository | done – https://github.com/rg-devlab/albatros-qr-ordering (deploy key per repo) |

## Live URLs (current)

The public URL is a Cloudflare quick tunnel and **changes whenever the tunnel process restarts**.
Always read the current one from `data/public_url.txt` (or `pm2 logs albatros-tunnel`).

- Presentation / QR codes: `<public-url>/demo`
- Staff: `<public-url>/staff` · Admin: `<public-url>/admin` · Platform: `<public-url>/platform`

Credentials: `data/credentials.json` on the server (chmod 600, not in git).

## Key decisions

- **Integer money (bani)**, commission rate frozen on each order (`commissionRateBps`), commission record
  recomputed on every payment/refund/delivery; eligible only when delivered **and** paid (net of refunds).
- **Payment status is independent from order status.** Online payments are simulated behind a
  `PaymentProvider` interface (`SimulatedPaymentProvider`) so a real PSP (Stripe/Netopia) can be dropped in.
- **Beach cash orders require staff acceptance** (zone flag `cashRequiresConfirmation`); restaurant
  "pay later" orders are auto-confirmed. Both are per-zone settings.
- **Fiscalization is tracking only** ("Nefiscalizată / Fiscalizată manual" + receipt ref + who/when + audit). No fiscal device integration.
- **Dedicated PostgreSQL cluster** run as the app user on 127.0.0.1:5433 (no root, no Docker group on this VPS);
  the system Postgres belongs to other apps and was not touched.
- **HTTPS via Cloudflare quick tunnel** (free, no account) until the owner provides an nginx vhost + DNS.
  QR URLs are derived from the request host, so they always match the current public URL.
- Identity for sockets and all writes is derived server-side (JWT cookie / session token), never from the client.

## Next steps

1. Owner: GoDaddy A record `albatros` → server IP, then `sudo bash deploy/install-nginx.sh` (sets `PUBLIC_URL`, drops the tunnel).
2. Optional: real PSP integration (Stripe / Netopia) behind the existing provider interface; webhooks.
3. Optional: physical-presence verification (rotating QR / geofence / table PIN) – see docs/LIMITATIONS.md.
4. Optional: product photos (licensed) instead of generated SVG illustrations.
