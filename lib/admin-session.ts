export interface AdminProfileQueryResult<TUser> {
  success: boolean;
  message: string;
  data?: TUser;
}

export const VERIFIED_ADMIN_PROFILE_HEADER = "x-amart-verified-admin-profile";

/** Share middleware-verified profile data through the React Query cache. */
export function adminProfileQueryOptions<TUser>(
  initialProfile: TUser | null,
  skipProfileCheck: boolean,
  fetchProfile: () => Promise<AdminProfileQueryResult<TUser>>,
) {
  return {
    queryKey: ["admin-profile"] as const,
    queryFn: fetchProfile,
    enabled: !initialProfile && !skipProfileCheck,
    initialData: initialProfile
      ? { success: true, message: "Verified by middleware.", data: initialProfile }
      : undefined,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  };
}
