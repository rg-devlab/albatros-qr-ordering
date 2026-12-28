import { createContext, useContext } from 'react';
import type { MenuProduct, MenuResponse } from '@albatros/shared';
import type { CartLine } from './cartStore';

export interface CustomerCtx {
  menu: MenuResponse;
  slug: string;
  token: string;
  scope: string;
  productsById: Map<string, MenuProduct>;
  refreshMenu: () => void;
  connected: boolean;
}
export const CustomerContext = createContext<CustomerCtx | null>(null);
export function useCustomer() {
  const c = useContext(CustomerContext);
  if (!c) throw new Error('CustomerContext missing');
  return c;
}

/** Client-side estimate (display only). The server recomputes everything at checkout. */
export function lineTotal(p: MenuProduct, line: CartLine): number {
  const unit = p.promoPriceBani ?? p.priceBani;
  const mods = p.modifierGroups.flatMap((g) => g.options).filter((o) => line.modifierOptionIds.includes(o.id)).reduce((s, o) => s + o.priceBani, 0);
  return (unit + mods) * line.quantity;
}
export function modifierNames(p: MenuProduct, ids: string[]): string[] {
  return p.modifierGroups.flatMap((g) => g.options).filter((o) => ids.includes(o.id)).map((o) => o.name);
}
