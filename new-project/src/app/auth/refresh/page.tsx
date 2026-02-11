"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

export default function RefreshPage() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/";

  useEffect(() => {
    async function run() {
      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
      });

      if (response.ok) {
        router.replace(next);
        router.refresh();
        return;
      }

      router.replace(`/auth/sign-in?next=${encodeURIComponent(next)}`);
    }

    void run();
  }, [next, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-blue-50">
      <p className="text-sm text-blue-800">Восстанавливаем сессию...</p>
    </main>
  );
}
