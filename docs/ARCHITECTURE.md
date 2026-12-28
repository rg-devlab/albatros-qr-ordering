# Architecture

## Overview

```
 phone (QR)  ─┐                      ┌─ PostgreSQL 16 (127.0.0.1:5433, own cluster)
 staff tablet ├─ HTTPS ─ Fastify API ─┤
 admin / SaaS ┘   │      + Socket.IO  └─ uploads/ (product images, validated)
                  └─ serves the built React SPA (history fallback)
```

One Node process (`apps/api/dist/server.js`) serves REST (`/api/*`), websockets (`/socket.io`),
uploads (`/uploads/*`) and the SPA. Horizontal scaling would only need a Socket.IO adapter (Redis).

## Domain model (Prisma)

- **Tenant** (restaurant): slug, brand, `settings` JSON (hours, pause, min order…), `commissionBps`,
  `commissionFreeUntil`, `isDemo`.
- **User**: `tenantId` (null for PLATFORM_ADMIN), role OWNER / MANAGER / WAITER / BARTENDER / KITCHEN / RUNNER / PLATFORM_ADMIN.
- **Zone** (Restaurant, Terasă, Plajă, VIP): allowed payment methods, `cashRequiresConfirmation`, prep estimate, ordering on/off.
- **Location** (table / terrace table / sunbed / umbrella / VIP): label + **secure non-sequential token**
  (20 chars, unambiguous alphabet, ~100 bits). Tokens can be rotated; old QR codes die immediately.
- **CustomerSession**: anonymous, persistent per device (localStorage), bound to a location.
- **Category, Product, ProductZoneAvailability, ModifierGroup/Option, ProductRecommendation, Station**.
- **Order** with denormalised zone/location labels, `commissionRateBps` frozen at creation,
  `(sessionId, idempotencyKey)` unique, timestamps per status; **OrderItem** keeps historical name/price;
  **PrepTask** per station; **Payment**, **Refund**, **FiscalRecord**, **ServiceRequest**,
  **CommissionRecord**, **AuditLog**.

Money is stored in integer bani. Commission = `floor((base * bps + 5000) / 10000)`.

## Order lifecycle

```
PLACED ──(online paid | restaurant cash/pay-later auto)──► CONFIRMED ──first task started──► PREPARING
   │        beach cash: staff "Acceptă"                                                       │
   │                                                                              all tasks ready
   ▼                                                                                          ▼
CANCELLED (auto full refund if paid)         DELIVERED ◄── "Livrată" ── DELIVERING ◄── "Preia" ── READY
```

Payment status (UNPAID / PENDING / PAID / FAILED / REFUNDED / PARTIALLY_REFUNDED) is separate.
A failed online payment keeps the order in PLACED; the customer can retry with another method or cancel.
Staff cannot start a task on an order that is still awaiting payment (409).

Routing: each product belongs to a station (Bar / Bucătărie; Pizzerie and Grătar exist but are inactive
by default). Checkout groups items into one **PrepTask per active station**; items of an inactive
station fall back to the kitchen. Bar and kitchen screens only show their own tasks; an item can be
ticked individually, and when all items of a task are ready the task is READY; when all tasks are
READY the order becomes READY and runners/waiters see it in "Livrări".

## Realtime

Socket.IO rooms: `tenant:{id}` (staff), `session:{id}` (one customer device), `platform`.
The server derives the identity from the JWT cookie / bearer or the customer session token during the
handshake and refuses anything else. Every order/task/request mutation emits a `StaffEvent`
(`order.created`, `order.updated`, `service.created`, `service.updated`) to the tenant room and the
customer's session room; the web clients update their TanStack Query caches directly from the event payload.
A WebAudio chime fires on the staff app for new orders / requests (toggleable).

## Multi-tenancy

Every tenant-scoped query includes `tenantId` taken from the **authenticated user**, never from the
request body. Public routes resolve the tenant from the `slug` + location token pair. Platform admin
routes are the only ones that span tenants. Tested in `apps/api/src/__tests__/security.test.ts`.

## Frontend

React 19 SPA, routes: `/demo`, `/:slug/order/:token/*` (menu, product sheet, cart, checkout, tracking,
orders), `/staff/*`, `/admin/*`, `/platform/*`. Cart is persisted per location token (zustand).
Checkout uses a stable idempotency key per attempt. The UI never shows success before the API has
persisted the order (`201 Created` → navigate to the tracking page by id). An offline banner appears
when the network drops and queries resume on reconnect.

## Shared package

`packages/shared` holds zod schemas (used for API validation **and** form types), enums, Romanian labels,
money helpers and view types, so the API and the web app never drift.
