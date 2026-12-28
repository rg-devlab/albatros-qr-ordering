import type {
  FiscalStatus, LocationType, OrderStatus, PaymentMethod, PaymentStatus, PrepTaskStatus,
  ServiceRequestType, StaffRole, StationKind, UserRole, ZoneKind, ProductTag,
} from './enums.js';

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PLACED: 'Comandă trimisă',
  CONFIRMED: 'Comandă confirmată',
  PREPARING: 'În preparare',
  READY: 'Gata de livrare',
  DELIVERING: 'În curs de livrare',
  DELIVERED: 'Livrată',
  CANCELLED: 'Anulată',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  UNPAID: 'Neplătită',
  PENDING: 'Plată în așteptare',
  PAID: 'Plătită',
  FAILED: 'Plată eșuată',
  REFUNDED: 'Rambursată',
  PARTIALLY_REFUNDED: 'Rambursată parțial',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  APPLE_PAY: 'Apple Pay',
  GOOGLE_PAY: 'Google Pay',
  CARD_ONLINE: 'Card online',
  CASH_ON_DELIVERY: 'Numerar la livrare',
  CARD_ON_DELIVERY: 'Card la livrare',
  PAY_LATER: 'Plătesc la final',
};

export const PREP_TASK_STATUS_LABEL: Record<PrepTaskStatus, string> = {
  PENDING: 'În așteptare',
  IN_PROGRESS: 'În lucru',
  READY: 'Gata',
  CANCELLED: 'Anulată',
};

export const FISCAL_STATUS_LABEL: Record<FiscalStatus, string> = {
  NONE: 'Nefiscalizată',
  MANUAL: 'Fiscalizată manual',
};

export const SERVICE_REQUEST_LABEL: Record<ServiceRequestType, string> = {
  CALL_WAITER: 'Cheamă ospătarul',
  REQUEST_BILL: 'Cere nota',
  HELP: 'Solicită ajutor',
};

export const ROLE_LABEL: Record<UserRole, string> = {
  PLATFORM_ADMIN: 'Administrator platformă',
  OWNER: 'Proprietar',
  MANAGER: 'Manager',
  WAITER: 'Ospătar',
  BARTENDER: 'Barman',
  KITCHEN: 'Bucătărie',
  RUNNER: 'Livrator',
};

export const STAFF_ROLE_LABEL: Record<StaffRole, string> = {
  OWNER: ROLE_LABEL.OWNER, MANAGER: ROLE_LABEL.MANAGER, WAITER: ROLE_LABEL.WAITER,
  BARTENDER: ROLE_LABEL.BARTENDER, KITCHEN: ROLE_LABEL.KITCHEN, RUNNER: ROLE_LABEL.RUNNER,
};

export const ZONE_KIND_LABEL: Record<ZoneKind, string> = {
  RESTAURANT: 'Restaurant',
  TERRACE: 'Terasă',
  BEACH: 'Plajă',
  VIP: 'Zonă VIP',
};

export const LOCATION_TYPE_LABEL: Record<LocationType, string> = {
  TABLE: 'Masa',
  TERRACE_TABLE: 'Masa',
  SUNBED: 'Șezlong',
  UMBRELLA: 'Umbrela',
  VIP: 'Loja',
};

export const STATION_KIND_LABEL: Record<StationKind, string> = {
  BAR: 'Bar', KITCHEN: 'Bucătărie', PIZZA: 'Pizzerie', GRILL: 'Grătar', OTHER: 'Altele',
};

export const PRODUCT_TAG_LABEL: Record<ProductTag, string> = {
  RECOMMENDED: 'Recomandat', POPULAR: 'Popular', PROMO: 'Promoție', NEW: 'Nou', VEGETARIAN: 'Vegetarian', SPICY: 'Picant',
};

export const ALLERGEN_LABEL: Record<string, string> = {
  gluten: 'Gluten', lactoza: 'Lactoză', oua: 'Ouă', peste: 'Pește', crustacee: 'Crustacee', nuci: 'Nuci',
  arahide: 'Arahide', soia: 'Soia', telina: 'Țelină', mustar: 'Muștar', susan: 'Susan', sulfiti: 'Sulfiți', moluste: 'Moluște',
};

export function locationDisplay(zoneKind: ZoneKind, type: LocationType, label: string): string {
  return `${ZONE_KIND_LABEL[zoneKind]} – ${LOCATION_TYPE_LABEL[type]} ${label}`;
}
