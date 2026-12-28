import { z } from 'zod';
import {
  LOCATION_TYPES, PAYMENT_METHODS, PRODUCT_TAGS, SERVICE_REQUEST_TYPES, STAFF_ROLES, STATION_KINDS, ZONE_KINDS,
} from './enums.js';

const id = z.string().min(1).max(64);
const bani = z.number().int().min(0).max(1_000_000_000);

export const cartItemSchema = z.object({
  productId: id,
  quantity: z.number().int().min(1).max(50),
  modifierOptionIds: z.array(id).max(30).default([]),
  note: z.string().trim().max(200).optional(),
});
export type CartItemInput = z.infer<typeof cartItemSchema>;

export const checkoutSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(60),
  paymentMethod: z.enum(PAYMENT_METHODS),
  note: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().min(8).max(100),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const quoteSchema = z.object({ items: z.array(cartItemSchema).max(60) });

export const serviceRequestSchema = z.object({
  type: z.enum(SERVICE_REQUEST_TYPES),
  note: z.string().trim().max(200).optional(),
});

export const simulatePaymentSchema = z.object({
  outcome: z.enum(['SUCCESS', 'FAIL']),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(6).max(200),
});

export const rejectOrderSchema = z.object({ reason: z.string().trim().min(2).max(300) });
export const cancelOrderSchema = z.object({ reason: z.string().trim().min(2).max(300) });
export const refundSchema = z.object({ amountBani: bani.min(1), reason: z.string().trim().min(2).max(300) });
export const fiscalizeSchema = z.object({ receiptRef: z.string().trim().max(80).optional() });
export const assignRunnerSchema = z.object({ userId: id.nullable() });

export const productUpsertSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(600).default(''),
  priceBani: bani,
  promoPriceBani: bani.nullable().optional(),
  categoryId: id,
  stationId: id.nullable().optional(),
  allergens: z.array(z.string().max(30)).max(14).default([]),
  tags: z.array(z.enum(PRODUCT_TAGS)).max(6).default([]),
  portion: z.string().trim().max(60).nullable().optional(),
  prepMinutes: z.number().int().min(0).max(240).default(10),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  zoneAvailability: z.array(z.object({ zoneId: id, available: z.boolean() })).optional(),
  recommendedIds: z.array(id).max(6).optional(),
  modifierGroups: z.array(z.object({
    id: id.optional(),
    name: z.string().trim().min(1).max(80),
    required: z.boolean().default(false),
    minSelect: z.number().int().min(0).max(20).default(0),
    maxSelect: z.number().int().min(1).max(20).default(1),
    options: z.array(z.object({
      id: id.optional(),
      name: z.string().trim().min(1).max(80),
      priceBani: bani,
      active: z.boolean().default(true),
    })).max(30),
  })).max(10).optional(),
});
export type ProductUpsertInput = z.infer<typeof productUpsertSchema>;

export const categoryUpsertSchema = z.object({
  name: z.string().trim().min(2).max(80),
  icon: z.string().trim().max(8).optional(),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  active: z.boolean().default(true),
});

export const stationUpsertSchema = z.object({
  name: z.string().trim().min(2).max(60),
  kind: z.enum(STATION_KINDS),
  active: z.boolean().default(true),
});

export const zoneUpsertSchema = z.object({
  name: z.string().trim().min(2).max(60),
  kind: z.enum(ZONE_KINDS),
  orderingEnabled: z.boolean().default(true),
  paymentMethods: z.array(z.enum(PAYMENT_METHODS)).min(1),
  cashRequiresConfirmation: z.boolean().default(false),
  estimatedPrepMinutes: z.number().int().min(1).max(240).default(20),
});

export const locationCreateSchema = z.object({
  zoneId: id,
  type: z.enum(LOCATION_TYPES),
  label: z.string().trim().min(1).max(20),
  count: z.number().int().min(1).max(100).default(1),
});
export const locationUpdateSchema = z.object({
  label: z.string().trim().min(1).max(20).optional(),
  active: z.boolean().optional(),
  zoneId: id.optional(),
});

export const staffUpsertSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  role: z.enum(STAFF_ROLES),
  password: z.string().min(8).max(200).optional(),
  active: z.boolean().default(true),
});

export const openingHoursSchema = z.array(z.object({
  day: z.number().int().min(0).max(6),
  open: z.string().regex(/^\d{2}:\d{2}$/),
  close: z.string().regex(/^\d{2}:\d{2}$/),
  closed: z.boolean().default(false),
})).length(7);

export const tenantSettingsSchema = z.object({
  orderingPaused: z.boolean().default(false),
  pausedMessage: z.string().trim().max(200).default(''),
  minOrderBani: bani.default(0),
  serviceRequestsEnabled: z.boolean().default(true),
  openingHours: openingHoursSchema.optional(),
  enforceOpeningHours: z.boolean().default(false),
});
export type TenantSettings = z.infer<typeof tenantSettingsSchema>;

export const tenantUpsertSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(40).regex(/^[a-z0-9-]+$/),
  status: z.enum(['ACTIVE', 'SUSPENDED']).default('ACTIVE'),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#0B2545'),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#13A89E'),
  logoText: z.string().trim().min(1).max(40),
  tagline: z.string().trim().max(120).default(''),
  commissionBps: z.number().int().min(0).max(5000).default(300),
  commissionFreeUntil: z.string().datetime().nullable().optional(),
});
