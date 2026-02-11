"use client";

import { ShieldCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useMemo, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { authFetch } from "@/lib/auth/client";
import { parseApiError } from "@/lib/auth/parse-api-error";
import { useAsyncAction } from "@/lib/auth/use-async-action";

function TwoFactorPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = useMemo(() => searchParams.get("next") ?? "/", [searchParams]);

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { run, isLoading } = useAsyncAction(async () => {
    setError(null);

    const response = await authFetch("/api/auth/2fa/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
      retryOn401: false,
    });

    if (!response.ok) {
      const parsed = await parseApiError(response, "Неверный код");
      setError(parsed.message);
      return;
    }

    toast.success("2FA подтверждено");
    router.push(next);
    router.refresh();
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void run();
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-10">
      <Card className="w-full border-border/60 bg-card/90 shadow-xl shadow-primary/10 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-2xl">Подтверждение 2FA</CardTitle>
          <p className="text-sm text-muted-foreground">Введите код из приложения-аутентификатора.</p>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode="numeric"
              pattern="[0-9]{6}"
              placeholder="000000"
              className="text-center text-lg tracking-[0.2em]"
              required
            />

            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <Button type="submit" disabled={isLoading} className="w-full">
              <ShieldCheck className="size-4" />
              {isLoading ? "Проверяем..." : "Подтвердить"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

export default function TwoFactorPage() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <TwoFactorPageContent />
    </Suspense>
  );
}
