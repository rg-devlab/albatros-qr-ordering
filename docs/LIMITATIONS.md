# Known limitations, production requirements, cost

## Limitations of the demo

- **Payments are simulated.** The `PaymentProvider` abstraction exists, but no PSP is connected.
  Apple Pay / Google Pay / card are buttons that open a simulator with "success / fail".
- **Fiscalization is tracked, not performed.** Staff mark an order "Fiscalizată manual" with an optional
  receipt reference; no fiscal printer / e-Factura / SAF-T integration.
- **Public URL is a Cloudflare quick tunnel.** It changes on every tunnel restart, so printed QR codes
  would break; it is adequate for a live demo, not for a venue. A subdomain fixes this (see DEPLOYMENT.md).
- **No physical-presence check**: anyone with the link can order to that table. Options are listed in SECURITY.md.
- **Product images are generated illustrations** (SVG with icons), not photos.
- **Single process, in-memory Socket.IO**: fine for one venue; multi-instance needs the Redis adapter.
- **No e-mail/SMS/push**: notifications are in-app (socket + chime) only.
- **Reporting is operational**, not accounting-grade (no VAT breakdown, no invoices to tenants yet).
- Demo accounts are public by design (one-click); the platform admin is password-protected.

## Required for production

1. Dedicated domain + nginx + Let's Encrypt (root access or hosting change).
2. PSP integration (Stripe or Netopia for Romania) with signed, idempotent webhooks; Apple/Google Pay via the PSP.
3. Fiscal compliance: a certified fiscal printer/cloud fiscal service, e-Factura where applicable.
4. GDPR: privacy notice for customers, retention policy for sessions/orders, DPA with tenants.
5. Tenant onboarding/self-service, invoices for commissions, settlement payouts (platform never holds funds).
6. Monitoring/alerting (uptime, error tracking), off-site backups, staging environment.
7. Hardware per venue: tablets for Bar/Kitchen, phones for runners, printed QR labels (PDF generator exists).
8. Load testing for a full beach day; Redis adapter if more than one API instance.

## Estimated monthly cost (production, one venue)

| Item | Estimate |
|---|---|
| VPS 2 vCPU / 4 GB (app + Postgres) | ~6–12 € |
| Domain | ~1 €/month (≈12 €/year) |
| TLS (Let's Encrypt) | 0 € |
| Managed Postgres (optional, instead of self-hosted) | 15–25 € |
| Object storage for images (optional) | 1–5 € |
| Error tracking / uptime monitoring (free tiers) | 0–10 € |
| PSP fees | per transaction (typically ~1.4–2.9 % + fixed fee) |
| **Total infrastructure** | **≈ 10–50 € / month** |

The current demo costs nothing extra: it runs on an existing VPS with a free Cloudflare quick tunnel.
