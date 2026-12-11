import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { addMoney, multiplyMoney } from '@inventory/shared';

/**
 * The items of the sale being rung up. Kept in session storage so a refresh or a
 * quick look at another tab does not lose a half-finished sale.
 */

export interface BasketItem {
  variantId: string;
  productId: string;
  productName: string;
  imageUrl: string | null;
  size: string;
  color: string;
  price: string;
  quantity: number;
  /** Stock when the item was added, so the stepper cannot go past it. */
  available: number;
}

interface BasketValue {
  items: BasketItem[];
  count: number;
  total: string;
  add: (item: BasketItem) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
}

const STORAGE_KEY = 'taptobuy.basket';

const BasketContext = createContext<BasketValue | null>(null);

function load(): BasketItem[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as BasketItem[]) : [];
  } catch {
    return [];
  }
}

export function BasketProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<BasketItem[]>(load);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage can be full or blocked; the basket still works for this visit.
    }
  }, [items]);

  const add = useCallback((item: BasketItem) => {
    setItems((current) => {
      const existing = current.find((entry) => entry.variantId === item.variantId);
      if (!existing) return [...current, item];
      return current.map((entry) =>
        entry.variantId === item.variantId
          ? {
              ...entry,
              quantity: Math.min(entry.quantity + item.quantity, item.available),
              available: item.available,
            }
          : entry,
      );
    });
  }, []);

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    setItems((current) =>
      current.map((entry) => (entry.variantId === variantId ? { ...entry, quantity } : entry)),
    );
  }, []);

  const remove = useCallback((variantId: string) => {
    setItems((current) => current.filter((entry) => entry.variantId !== variantId));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<BasketValue>(
    () => ({
      items,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      total: items.reduce(
        (sum, item) => addMoney(sum, multiplyMoney(item.price, item.quantity)),
        '0.00',
      ),
      add,
      setQuantity,
      remove,
      clear,
    }),
    [items, add, setQuantity, remove, clear],
  );

  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

export function useBasket(): BasketValue {
  const context = useContext(BasketContext);
  if (!context) throw new Error('useBasket must be used inside a BasketProvider.');
  return context;
}
