export const USER_ROLES = ['PLATFORM_ADMIN', 'OWNER', 'MANAGER', 'WAITER', 'BARTENDER', 'KITCHEN', 'RUNNER'] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const STAFF_ROLES = ['OWNER', 'MANAGER', 'WAITER', 'BARTENDER', 'KITCHEN', 'RUNNER'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const ZONE_KINDS = ['RESTAURANT', 'TERRACE', 'BEACH', 'VIP'] as const;
export type ZoneKind = (typeof ZONE_KINDS)[number];

export const LOCATION_TYPES = ['TABLE', 'TERRACE_TABLE', 'SUNBED', 'UMBRELLA', 'VIP'] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

export const ORDER_STATUSES = ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERING', 'DELIVERED', 'CANCELLED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ['APPLE_PAY', 'GOOGLE_PAY', 'CARD_ONLINE', 'CASH_ON_DELIVERY', 'CARD_ON_DELIVERY', 'PAY_LATER'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const ONLINE_PAYMENT_METHODS: readonly PaymentMethod[] = ['APPLE_PAY', 'GOOGLE_PAY', 'CARD_ONLINE'];

export const PAYMENT_STATUSES = ['UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PREP_TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'READY', 'CANCELLED'] as const;
export type PrepTaskStatus = (typeof PREP_TASK_STATUSES)[number];

export const FISCAL_STATUSES = ['NONE', 'MANUAL'] as const;
export type FiscalStatus = (typeof FISCAL_STATUSES)[number];

export const SERVICE_REQUEST_TYPES = ['CALL_WAITER', 'REQUEST_BILL', 'HELP'] as const;
export type ServiceRequestType = (typeof SERVICE_REQUEST_TYPES)[number];
export const SERVICE_REQUEST_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const;
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

export const STATION_KINDS = ['BAR', 'KITCHEN', 'PIZZA', 'GRILL', 'OTHER'] as const;
export type StationKind = (typeof STATION_KINDS)[number];

export const TENANT_STATUSES = ['ACTIVE', 'SUSPENDED'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const PRODUCT_TAGS = ['RECOMMENDED', 'POPULAR', 'PROMO', 'NEW', 'VEGETARIAN', 'SPICY'] as const;
export type ProductTag = (typeof PRODUCT_TAGS)[number];
