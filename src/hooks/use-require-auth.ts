"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useCurrentUser } from "@/hooks/use-current-user";

export function useRequireAuth() {
  const router = useRouter();
  const auth = useCurrentUser();

  useEffect(() => {
    if (!auth.isLoading && !auth.isAuthenticated) {
      router.replace("/auth/sign-in");
    }
  }, [auth.isAuthenticated, auth.isLoading, router]);

  return auth;
}
