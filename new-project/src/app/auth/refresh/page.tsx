"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { authFetch } from "@/lib/auth/client";

function RefreshPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/";

  useEffect(() => {
    async function run() {
      const response = await authFetch("/api/auth/refresh", {
        method: "POST",
        retryOn401: false,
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
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-10">
      <Card className="w-full border-border/60 bg-card/90 shadow-xl shadow-primary/10 backdrop-blur">
        <CardHeader>
          <CardTitle>Восстанавливаем сессию...</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </CardContent>
      </Card>
    </main>
  );
}

export default function RefreshPage() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <RefreshPageContent />
    </Suspense>
  );
}
