import { headers } from "next/headers";
import AdminLayoutWrapper from "./admin/_components/admin-layout-wrapper";
import { VERIFIED_ADMIN_PROFILE_HEADER } from "@/lib/admin-session";
import type { ApiAdminUser } from "@/lib/admin-types";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = await headers();
  let initialProfile: ApiAdminUser | null = null;
  const encodedProfile = requestHeaders.get(VERIFIED_ADMIN_PROFILE_HEADER);
  if (encodedProfile) {
    try {
      const profile = JSON.parse(decodeURIComponent(encodedProfile)) as ApiAdminUser;
      if (profile.id && ["admin", "superadmin"].includes(profile.role)) {
        initialProfile = profile;
      }
    } catch {
      // Protected routes will fetch and validate the profile in the client hook.
    }
  }

  return (
    <AdminLayoutWrapper initialProfile={initialProfile}>{children}</AdminLayoutWrapper>
  );
}
