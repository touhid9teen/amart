export const MAX_CART_ITEM_QUANTITY = 100;

export type StoredCartItem = {
  id: number;
  name: string;
  sellingPice: number;
  quantity: number;
  image?: string;
};

export type CartRecord = Record<string, StoredCartItem>;

export interface CartStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function normalizeCart(value: unknown): CartRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const result: CartRecord = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Partial<StoredCartItem>;
    const id = Number(item.id ?? key);
    const quantity = Number(item.quantity);
    const sellingPice = Number(item.sellingPice);

    if (
      !Number.isSafeInteger(id) ||
      id < 1 ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      !Number.isFinite(sellingPice) ||
      sellingPice < 0
    ) {
      continue;
    }

    result[String(id)] = {
      id,
      name: typeof item.name === "string" ? item.name : "Product",
      sellingPice,
      quantity: Math.min(quantity, MAX_CART_ITEM_QUANTITY),
      image: typeof item.image === "string" ? item.image : undefined,
    };
  }
  return result;
}

export function getCartTotals(items: CartRecord) {
  const values = Object.values(items);
  return {
    count: values.reduce((sum, item) => sum + item.quantity, 0),
    total: values.reduce((sum, item) => sum + item.quantity * item.sellingPice, 0),
  };
}

export function loadCart(storage: CartStorage): CartRecord {
  let value: unknown = {};
  try {
    const raw = storage.getItem("items");
    value = raw ? JSON.parse(raw) : {};
  } catch {
    // Replace invalid serialized data with an empty cart when storage is writable.
  }
  return persistCart(storage, value);
}

export function persistCart(storage: CartStorage, value: unknown): CartRecord {
  const items = normalizeCart(value);
  const { count, total } = getCartTotals(items);
  try {
    storage.setItem("items", JSON.stringify(items));
    storage.setItem("count", String(count));
    storage.setItem("total", String(total));
  } catch {
    // Keep the normalized cart in memory when browser storage is unavailable.
  }
  return items;
}
