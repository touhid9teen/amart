import { AuthProvider } from "@/contexts/auth-context";
import { CartProvider } from "@/contexts/cart-context";
import { AuthModalsProvider } from "@/providers/auth-modal-provider";
import ReactQueryProvider from "@/providers/react-query-provider";
import type { Metadata } from "next";
import NextTopLoader from "nextjs-toploader";
import type React from "react";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Amart",
  description: "Your one-stop shop for premium organic products",
  icons: {
    icon: "/amart.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased" suppressHydrationWarning>
        <NextTopLoader height={3} showSpinner={false} />
        <ReactQueryProvider>
          <AuthProvider>
            <CartProvider>
              <Toaster position="top-center" />
              <AuthModalsProvider />
              {children}
            </CartProvider>
          </AuthProvider>
        </ReactQueryProvider>
      </body>
    </html>
  );
}
