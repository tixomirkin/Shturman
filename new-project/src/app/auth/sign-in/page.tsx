"use client";

import { startAuthentication } from "@simplewebauthn/browser";
import { KeyRound, LogIn } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useMemo, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authFetch } from "@/lib/auth/client";
import { parseApiError } from "@/lib/auth/parse-api-error";
import { useAsyncAction } from "@/lib/auth/use-async-action";

type ApiPayload<T> = {
  ok: boolean;
  message?: string;
  data?: T;
};

function SignInPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = useMemo(() => searchParams.get("next") ?? "/", [searchParams]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { run, isLoading } = useAsyncAction(async (mode: "password" | "passkey") => {
    setError(null);

    if (mode === "password") {
      const response = await authFetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
        retryOn401: false,
      });

      const payload = (await response.json()) as ApiPayload<{ requires2fa?: boolean }>;

      if (!response.ok || !payload.ok) {
        setError(payload.message ?? "Не удалось войти");
        return;
      }

      if (payload.data?.requires2fa) {
        router.push(`/auth/2fa?next=${encodeURIComponent(next)}`);
        return;
      }

      toast.success("Вход выполнен");
      router.push(next);
      router.refresh();
      return;
    }

    if (!email) {
      setError("Сначала укажите email для входа через passkey");
      return;
    }

    const optionsRes = await authFetch("/api/auth/passkeys/login/options", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
      retryOn401: false,
    });

    if (!optionsRes.ok) {
      const parsed = await parseApiError(optionsRes, "Не удалось начать вход через passkey");
      setError(parsed.message);
      return;
    }

    const optionsPayload = (await optionsRes.json()) as ApiPayload<Record<string, unknown>>;

    if (!optionsPayload.ok || !optionsPayload.data) {
      setError(optionsPayload.message ?? "Не удалось начать вход через passkey");
      return;
    }

    const credential = await startAuthentication({
      optionsJSON: optionsPayload.data as unknown as Parameters<
        typeof startAuthentication
      >[0]["optionsJSON"],
    });

    const verifyRes = await authFetch("/api/auth/passkeys/login/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, credential }),
      retryOn401: false,
    });

    if (!verifyRes.ok) {
      const parsed = await parseApiError(verifyRes, "Ошибка входа через passkey");
      setError(parsed.message);
      return;
    }

    toast.success("Вход через passkey выполнен");
    router.push(next);
    router.refresh();
  });

  function onPasswordSignIn(event: FormEvent) {
    event.preventDefault();
    void run("password");
  }

  function onPasskeySignIn() {
    void run("passkey");
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-10">
      <Card className="w-full border-border/60 bg-card/90 shadow-xl shadow-primary/10 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-2xl">Вход в Shturman</CardTitle>
          <p className="text-sm text-muted-foreground">
            Используйте корпоративные учетные данные или passkey.
          </p>
        </CardHeader>

        <CardContent>
          <form className="space-y-4" onSubmit={onPasswordSignIn}>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Пароль</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            {error ? (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Button type="submit" disabled={isLoading} className="w-full">
                <LogIn className="size-4" />
                {isLoading ? "Проверяем..." : "Войти"}
              </Button>

              <Button
                type="button"
                onClick={onPasskeySignIn}
                disabled={isLoading}
                variant="secondary"
                className="w-full"
              >
                <KeyRound className="size-4" />
                Войти с passkey
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <SignInPageContent />
    </Suspense>
  );
}
