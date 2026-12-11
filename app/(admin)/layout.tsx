import { cookies } from "next/headers";
import AdminLayoutWrapper from "./admin/_components/admin-layout-wrapper";
import { ADMIN_TOKEN_KEY } from "@/lib/admin-cookie-keys";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_TOKEN_KEY)?.value;

  // Pass only session presence; never serialize the HTTP-only token to a client component.
  return (
    <AdminLayoutWrapper hasSession={Boolean(token)}>{children}</AdminLayoutWrapper>
  );
}
