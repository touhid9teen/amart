"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import type { CartItem } from "@/lib/types";
import { getCartTotals, loadCart, normalizeCart, persistCart } from "@/lib/cart-utils";

type CartContextType = {
  cartCount: number;
  setCartCount: (count: number) => void;
  cartItems: Record<string, CartItem>;
  setCartItems: (items: Record<string, CartItem>) => void;
  totalAmount: number;
  updateCart: (updatedItems: Record<string, CartItem>) => void;
};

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
      storedItems = loadCart(localStorage);
    } catch {
      // Ignore and repair malformed cart storage.
    }
    const { count, total } = getCartTotals(storedItems);
    setCartItems(storedItems);
    setCartCount(count);
    setTotalAmount(total);
  }, []);

  const updateCart = (updatedItems: Record<string, CartItem>) => {
    const saveItems = normalizeCart(updatedItems);
    const { count, total } = getCartTotals(saveItems);
    setCartItems(saveItems);
    setCartCount(count);
    setTotalAmount(total);

    try { persistCart(localStorage, saveItems); } catch { /* Storage may be disabled. */ }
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
