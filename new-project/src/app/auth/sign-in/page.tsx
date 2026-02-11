"use client";

import { startAuthentication } from "@simplewebauthn/browser";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";

export default function SignInPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = useMemo(() => searchParams.get("next") ?? "/", [searchParams]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onPasswordSignIn(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        message?: string;
        data?: { requires2fa?: boolean };
      };

      if (!response.ok || !payload.ok) {
        setError(payload.message ?? "Не удалось войти");
        return;
      }

      if (payload.data?.requires2fa) {
        router.push(`/auth/2fa?next=${encodeURIComponent(next)}`);
        return;
      }

      router.push(next);
      router.refresh();
    } catch {
      setError("Ошибка сети. Повторите попытку.");
    } finally {
      setLoading(false);
    }
  }

  async function onPasskeySignIn() {
    if (!email) {
      setError("Сначала укажите email для входа через passkey");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const optionsRes = await fetch("/api/auth/passkeys/login/options", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const optionsPayload = await optionsRes.json();

      if (!optionsRes.ok || !optionsPayload.ok) {
        setError(optionsPayload.message ?? "Не удалось начать вход через passkey");
        return;
      }

      const credential = await startAuthentication(optionsPayload.data);

      const verifyRes = await fetch("/api/auth/passkeys/login/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, credential }),
      });

      const verifyPayload = await verifyRes.json();

      if (!verifyRes.ok || !verifyPayload.ok) {
        setError(verifyPayload.message ?? "Ошибка входа через passkey");
        return;
      }

      router.push(next);
      router.refresh();
    } catch {
      setError("Passkey вход не завершен");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-blue-50 px-4 py-16">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-blue-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-blue-950">Вход в Shturman</h1>
        <p className="mt-2 text-sm text-blue-800/80">
          Используйте корпоративные учетные данные для входа.
        </p>

        <form className="mt-6 space-y-4" onSubmit={onPasswordSignIn}>
          <div>
            <label className="mb-1 block text-sm font-medium text-blue-900">Email</label>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-lg border border-blue-200 px-3 py-2 text-sm outline-none ring-blue-500 transition focus:ring"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-blue-900">Пароль</label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border border-blue-200 px-3 py-2 text-sm outline-none ring-blue-500 transition focus:ring"
              required
            />
          </div>

          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? "Входим..." : "Войти"}
          </button>

          <button
            type="button"
            onClick={onPasskeySignIn}
            disabled={loading}
            className="w-full rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-100 disabled:opacity-60"
          >
            Войти с passkey
          </button>
        </form>
      </div>
    </main>
  );
}
