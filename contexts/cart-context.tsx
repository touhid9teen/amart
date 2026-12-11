"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import type { CartItem } from "@/lib/types";

type CartContextType = {
  cartCount: number;
  setCartCount: (count: number) => void;
  cartItems: Record<string, CartItem>;
  setCartItems: (items: Record<string, CartItem>) => void;
  totalAmount: number;
  updateCart: (updatedItems: Record<string, CartItem>) => void;
};

function normalizeCart(value: unknown): Record<string, CartItem> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, CartItem> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Partial<CartItem>;
    const id = Number(item.id ?? key);
    const quantity = Number(item.quantity);
    const sellingPice = Number(item.sellingPice);
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100 || !Number.isFinite(sellingPice) || sellingPice < 0) continue;
    result[String(id)] = {
      id,
      name: typeof item.name === "string" ? item.name : "Product",
      sellingPice,
      quantity,
      image: typeof item.image === "string" ? item.image : undefined,
    };
  }
  return result;
}

function getTotals(items: Record<string, CartItem>) {
  const values = Object.values(items);
  return {
    count: values.reduce((sum, item) => sum + item.quantity, 0),
    total: values.reduce((sum, item) => sum + item.quantity * item.sellingPice, 0),
  };
}

const CartContext = createContext<CartContextType>({
  cartCount: 0,
  setCartCount: () => {},
  cartItems: {},
  setCartItems: () => {},
  totalAmount: 0,
  updateCart: () => {},
});

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [cartCount, setCartCount] = useState(0);
  const [cartItems, setCartItems] = useState<Record<string, CartItem>>({});
  const [totalAmount, setTotalAmount] = useState(0);

  // Load from localStorage initially
  useEffect(() => {
    let storedItems: Record<string, CartItem> = {};
    try {
      storedItems = normalizeCart(JSON.parse(localStorage.getItem("items") || "{}"));
    } catch {
      // Ignore and repair malformed cart storage.
    }
    const { count, total } = getTotals(storedItems);
    setCartItems(storedItems);
    setCartCount(count);
    setTotalAmount(total);
    try { localStorage.setItem("items", JSON.stringify(storedItems)); } catch { /* Storage may be disabled. */ }
  }, []);

  const updateCart = (updatedItems: Record<string, CartItem>) => {
    const saveItems = normalizeCart(updatedItems);
    const { count, total } = getTotals(saveItems);
    setCartItems(saveItems);
    setCartCount(count);
    setTotalAmount(total);

    try {
      localStorage.setItem("items", JSON.stringify(saveItems));
      localStorage.setItem("count", String(count));
      localStorage.setItem("total", String(total));
    } catch { /* Cart remains available in memory if storage is unavailable. */ }
  };

  return (
    <CartContext.Provider
      value={{
        cartCount,
        setCartCount,
        cartItems,
        setCartItems,
        totalAmount,
        updateCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }

  return context;
}
