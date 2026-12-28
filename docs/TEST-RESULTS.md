# Automated tests – results (2026-12-28)

## API integration tests – Vitest (`pnpm test`)

Run against a real PostgreSQL test database (`albatros_test`), app booted in-process, seed without history.

```
 ✓ src/__tests__/ordering.test.ts (15 tests)
 ✓ src/__tests__/security.test.ts (8 tests)
 Test Files  2 passed (2) · Tests  23 passed (23) · ~15 s
```

Covered flows:

- QR token → correct location/zone; unknown token / wrong tenant slug → 404
- Beach menu hides beach-unavailable products; beach zone has no "pay later"; cash needs confirmation
- Server-side pricing incl. modifiers; client prices ignored; missing required modifier → 400; inactive product → 400
- Checkout creates one Bar task + one Kitchen task; duplicate checkout (same idempotency key) returns the same order
- Failed simulated payment keeps PLACED/FAILED, staff cannot start tasks (409); retry with another method → PAID/CONFIRMED; replaying a finished payment → 409
- Full lifecycle bar + kitchen → READY → DELIVERING → DELIVERED → manual fiscalization (who/when, second time 409) → commission 3 % (58,00 lei → 1,74 lei)
- Beach cash: staff accept → ready → delivered; commission ineligible until cash is collected, eligible after
- Pay later auto-confirmed in the restaurant; refused on the beach
- Cancel of a paid order → automatic full refund, commission ineligible; partial refund → base reduced
- Emergency stop: menu shows the reason, checkout → 409
- Websockets: staff and customer receive `order.created` / `order.updated`; invalid credentials rejected
- Service request reaches staff; duplicate open request → 409; resolve
- Auth: 401 without login; bartender cannot refund/fiscalize/admin/platform; manager cannot access platform; platform admin cannot act as tenant staff; wrong password / inactive account → 401; demo-login cannot yield a platform admin
- Tenant isolation: another tenant's owner cannot read/act on Albatros orders, tasks, products, QR; customer sessions cannot read each other's orders
- Commission rate frozen per order; trial period → 0 %; CSV export
- Demo reset re-seeds only the demo tenant

## End-to-end – Playwright (`pnpm test:e2e`)

Production bundle served by the API against the test DB; Pixel 7 mobile viewport for phones; each actor
in its own browser context (separate cookies/storage = separate device).

```
 ✓ restaurant table: online payment → bar + kitchen → delivered, each on an independent device (13.6s)
 ✓ beach sunbed: cash order waits for staff confirmation; failed online payment can be retried (12.2s)
 ✓ menu search and service request reach the waiter (3.9s)
 3 passed (35.2s)
```

## Manual verification

- Public HTTPS URL: `/api/health` 200, `/demo` renders both QR codes pointing to the public host,
  customer menu loads on a mobile viewport through the tunnel, static product images served.
- Admin overview "orders by hour" buckets 10–22 local time (Europe/Bucharest) after the timezone fix.
- Screenshots were reviewed for every main screen (customer, staff, admin, platform, demo).

Chromium on this server needs extra shared libraries; run with
`LD_LIBRARY_PATH=$HOME/.local/chromium-libs/usr/lib/x86_64-linux-gnu:$HOME/.local/chromium-libs/lib/x86_64-linux-gnu`.
