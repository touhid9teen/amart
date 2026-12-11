"use client";

import CheckoutComponent from "./checkout-component";
import { CheckoutFormSkeleton, CartItemsSkeleton } from "./skeleton-loader";
import { useRouter } from "next/navigation";
import { useCart } from "@/contexts/cart-context";
import { useAuth } from "@/contexts/auth-context";
import { toast } from "sonner";
import { useState } from "react";
import { submitOrderServer } from "@/lib/actions";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

interface CheckoutFormData {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  city: string;
  area: string;
  address: string;
  postalCode: string;
  orderNotes: string;
}

interface OrderData {
  address: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  city: string;
  area: string;
  postal_code: string;
  order_notes: string;
  items: { product_id: number; quantity: number }[];
}

function LoadingSkeleton() {
  return (
    <main className="min-h-screen" style={{ background: "#f5f4f0" }}>
      {/* Top bar skeleton */}
      <div
        className="sticky top-0 z-40 border-b"
        style={{
          background: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(16px)",
          borderColor: "#e8e5de",
        }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-4">
          <div
            className="rounded-full animate-pulse"
            style={{ width: 36, height: 36, background: "#e8e4dc" }}
          />
          <div
            className="flex-1 h-2 rounded-full animate-pulse"
            style={{ background: "#e8e4dc" }}
          />
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="lg:grid lg:grid-cols-5 lg:gap-8">
          <div className="lg:col-span-3">
            <CheckoutFormSkeleton />
          </div>
          <div className="lg:col-span-2 mt-6 lg:mt-0">
            <CartItemsSkeleton />
          </div>
        </div>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cartItems, updateCart } = useCart();
  const { isAuthLoading } = useAuth();
  const [loading, setLoading] = useState(false);

  const handleOrderSubmit = async (formData: CheckoutFormData) => {
    if (loading) return;
    const items = Object.values(cartItems);
    if (!items.length || items.some((item) => !Number.isSafeInteger(item.id) || item.id < 1 || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 100)) {
      toast.error("Your cart is empty or contains invalid quantities.");
      return;
    }
    setLoading(true);
    try {
      const orderData: OrderData = {
        address: formData.address.trim(),
        first_name: formData.firstName.trim(),
        last_name: formData.lastName.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        city: formData.city.trim(),
        area: formData.area.trim(),
        postal_code: formData.postalCode.trim(),
        order_notes: formData.orderNotes,
        items: items.map(({ id, quantity }) => ({ product_id: id, quantity })),
      };

      const res = await submitOrderServer(orderData);

      if (!res.success) {
        throw new Error(res.message || "Order submission failed.");
      }

      const data = res.data as { order_id?: string } | undefined;
      if (!data?.order_id) throw new Error("The server did not return an order ID.");
      router.replace(`/order-conformation?page=success&id=${data.order_id}`);
      setTimeout(() => updateCart({}), 0);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Order failed. Please try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (isAuthLoading) return <LoadingSkeleton />;

  return (
    <main className="min-h-screen" style={{ background: "#f5f4f0" }}>
      {/* ── Sticky Top Bar ── */}
      <div
        className="sticky top-0 z-40 border-b"
        style={{
          background: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(16px)",
          borderColor: "#e8e5de",
        }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 group"
            style={{ textDecoration: "none" }}
          >
            <span
              className="flex items-center justify-center transition-all duration-200 group-hover:bg-gray-100"
              style={{
                width: 36,
                height: 36,
                background: "#fff",
              }}
            >
              <ArrowLeft size={18} strokeWidth={3} style={{ color: "#333" }} />
            </span>
            <span
              className="hidden sm:inline"
              style={{
                color: "#333",
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              Continue Shopping
            </span>
          </Link>

          <div className="flex-1" />
        </div>
      </div>

      {/* ── Main Content ── */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <CheckoutComponent
          onOrderSubmit={handleOrderSubmit}
          loading={loading}
        />
      </div>
    </main>
  );
}
