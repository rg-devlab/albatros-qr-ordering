import type {
  FiscalStatus, LocationType, OrderStatus, PaymentMethod, PaymentStatus, PrepTaskStatus,
  ProductTag, ServiceRequestStatus, ServiceRequestType, StationKind, UserRole, ZoneKind,
} from './enums.js';

export interface AuthUser {
  id: string;
  tenantId: string | null;
  email: string;
  name: string;
  role: UserRole;
}

export interface MenuModifierOption { id: string; name: string; priceBani: number }
export interface MenuModifierGroup {
  id: string; name: string; required: boolean; minSelect: number; maxSelect: number; options: MenuModifierOption[];
}
export interface MenuProduct {
  id: string; name: string; description: string; priceBani: number; promoPriceBani: number | null;
  imageUrl: string | null; allergens: string[]; tags: ProductTag[]; portion: string | null;
  categoryId: string; available: boolean; prepMinutes: number; modifierGroups: MenuModifierGroup[];
  recommendedIds: string[];
}
export interface MenuCategory { id: string; name: string; icon: string | null; sortOrder: number }
export interface MenuResponse {
  tenant: { id: string; slug: string; name: string; logoText: string; tagline: string; brandColor: string; accentColor: string };
  location: { id: string; type: LocationType; label: string; display: string; active: boolean };
  zone: { id: string; name: string; kind: ZoneKind; orderingEnabled: boolean; paymentMethods: PaymentMethod[]; cashRequiresConfirmation: boolean; estimatedPrepMinutes: number };
  ordering: { open: boolean; reason: string | null; minOrderBani: number; serviceRequestsEnabled: boolean };
  categories: MenuCategory[];
  products: MenuProduct[];
  session: { token: string };
}

export interface OrderItemView {
  id: string; productId: string | null; productName: string; unitPriceBani: number; quantity: number;
  modifiersTotalBani: number; lineTotalBani: number; note: string | null; stationName: string | null;
  status: PrepTaskStatus; modifiers: { groupName: string; optionName: string; priceBani: number }[];
}
export interface PrepTaskView {
  id: string; stationId: string; stationName: string; stationKind: StationKind; status: PrepTaskStatus;
  startedAt: string | null; readyAt: string | null; itemIds: string[];
}
export interface OrderView {
  id: string; number: number; tenantId: string; status: OrderStatus; paymentMethod: PaymentMethod; paymentStatus: PaymentStatus;
  fiscalStatus: FiscalStatus; fiscalReceiptRef: string | null; fiscalConfirmedBy: string | null; fiscalConfirmedAt: string | null;
  zone: { id: string; name: string; kind: ZoneKind }; location: { id: string; type: LocationType; label: string; display: string };
  subtotalBani: number; totalBani: number; refundedBani: number; note: string | null; priority: number;
  isSeed: boolean; commissionRateBps: number; cancelReason: string | null; assignedRunner: { id: string; name: string } | null;
  placedAt: string; confirmedAt: string | null; preparingAt: string | null; readyAt: string | null; deliveringAt: string | null;
  deliveredAt: string | null; cancelledAt: string | null;
  items: OrderItemView[]; tasks: PrepTaskView[];
  payment: { id: string; status: PaymentStatus; amountBani: number; refundedBani: number; providerRef: string | null; failureReason: string | null } | null;
}

export interface ServiceRequestView {
  id: string; type: ServiceRequestType; status: ServiceRequestStatus; note: string | null; createdAt: string;
  location: { id: string; label: string; type: LocationType; display: string }; zone: { id: string; name: string; kind: ZoneKind };
}

export type StaffEvent =
  | { type: 'order.created'; order: OrderView }
  | { type: 'order.updated'; order: OrderView }
  | { type: 'service_request.created'; request: ServiceRequestView }
  | { type: 'service_request.updated'; request: ServiceRequestView }
  | { type: 'menu.updated' }
  | { type: 'settings.updated' };
