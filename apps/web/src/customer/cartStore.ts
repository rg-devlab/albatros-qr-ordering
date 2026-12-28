import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartLine { key: string; productId: string; quantity: number; modifierOptionIds: string[]; note?: string }
interface CartState {
  carts: Record<string, CartLine[]>;
  add: (scope: string, line: Omit<CartLine, 'key'>) => void;
  setQty: (scope: string, key: string, qty: number) => void;
  remove: (scope: string, key: string) => void;
  clear: (scope: string) => void;
}
export const lineKey = (l: Omit<CartLine, 'key'>) => `${l.productId}|${[...l.modifierOptionIds].sort().join(',')}|${l.note ?? ''}`;

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      carts: {},
      add: (scope, line) => set((s) => {
        const key = lineKey(line);
        const list = s.carts[scope] ?? [];
        const existing = list.find((l) => l.key === key);
        const next = existing ? list.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + line.quantity) } : l)) : [...list, { ...line, key }];
        return { carts: { ...s.carts, [scope]: next } };
      }),
      setQty: (scope, key, qty) => set((s) => ({ carts: { ...s.carts, [scope]: (s.carts[scope] ?? []).map((l) => (l.key === key ? { ...l, quantity: qty } : l)).filter((l) => l.quantity > 0) } })),
      remove: (scope, key) => set((s) => ({ carts: { ...s.carts, [scope]: (s.carts[scope] ?? []).filter((l) => l.key !== key) } })),
      clear: (scope) => set((s) => ({ carts: { ...s.carts, [scope]: [] } })),
    }),
    { name: 'albatros-cart-v1' },
  ),
);
export const EMPTY_LINES: CartLine[] = [];
