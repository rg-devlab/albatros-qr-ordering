# Security notes

| Requirement | Implementation |
|---|---|
| Password hashing | bcryptjs, cost 10 (`lib/auth.ts`) |
| Sessions | httpOnly, SameSite=Lax cookie `albatros_session` with a 14h JWT; `Secure` in production; Bearer fallback for tooling |
| RBAC | `requireRole()` matrices per action: ADMIN = OWNER/MANAGER; refund = OWNER/MANAGER; fiscalize/cancel = + WAITER; deliver/collect cash = + RUNNER; platform = PLATFORM_ADMIN only |
| Tenant isolation | `tenantId` always comes from the authenticated user; cross-tenant ids return 404 (tested) |
| Validation | zod on every body/query/param; unknown fields stripped; Romanian error messages |
| Prices | Cart is re-priced server-side from the DB (`services/pricing.ts`); client prices are ignored; zone availability, active flags and modifier rules enforced |
| Payment status | Only the server (simulated provider) changes it; replaying a finished payment returns 409 |
| Idempotent checkout | Unique `(sessionId, idempotencyKey)`; replay returns the existing order with `created:false` |
| Rate limiting | `@fastify/rate-limit` 300 req/min per IP (trust proxy aware) |
| Websocket auth | Handshake verified server-side (JWT or session token); rooms joined by the server only |
| Audit log | Who/when/what for every staff/admin/platform mutation (`AuditLog`), visible in Admin → Activitate and Platform → Audit |
| Uploads | Magic-byte sniffing (`file-type`), jpeg/png/webp only, 3 MB cap, random file names, served statically without execution |
| Headers | helmet (CSP allowing only self + Google Fonts), no sniff, frameguard |
| Secrets | `.env` (600) + `data/` are git-ignored; demo credentials generated into `data/credentials.json` (600) |
| Demo controls | `demo-login` only when `DEMO_MODE=true` and only for tenant staff roles; demo reset requires PLATFORM_ADMIN |
| Robots | every page has `<meta name="robots" content="noindex, nofollow">` |
| Database | bound to 127.0.0.1 only, scram-sha-256, own role/password |

### Location tokens

20 characters from a 31-symbol alphabet (no 0/O/1/l/I) → ~99 bits of entropy, generated with
`crypto.randomBytes`. Rotating a token from the admin invalidates printed QR codes immediately.

### Not done / future

- Physical-presence verification (someone who photographed a QR can order from home): options are
  time-rotating QR codes on e-ink/phone displays, a per-table PIN printed under the QR that staff change
  daily, geofencing (coarse), or staff acceptance for first orders from a new device (already available per zone via
  `cashRequiresConfirmation`).
- Real PSP webhooks must verify signatures and be idempotent (the provider interface anticipates this).
- CSRF: cookie is SameSite=Lax and all mutations are JSON POST/PUT/PATCH (no form posts); a CSRF token
  layer is still advisable for production.
