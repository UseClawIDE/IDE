import { usePrivy } from "@privy-io/react-auth";
import { useQuery } from "@tanstack/react-query";

export function useAuth() {
  const { ready, authenticated, user: privyUser, login, logout, getAccessToken } = usePrivy();

  const { data: user, isLoading: isUserLoading } = useQuery({
    queryKey: ["/api/auth/user", privyUser?.id],
    queryFn: async () => {
      if (!authenticated || !privyUser) return null;
      const token = await getAccessToken();
      if (!token) return null;
      const res = await fetch("/api/auth/user", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: ready && authenticated && !!privyUser,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  return {
    user: authenticated ? user : null,
    isLoading: !ready || (authenticated && isUserLoading),
    isAuthenticated: ready && authenticated && !!user,
    login,
    logout,
    getAccessToken,
  };
}
