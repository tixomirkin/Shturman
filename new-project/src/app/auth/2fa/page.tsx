"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";

export default function TwoFactorPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = useMemo(() => searchParams.get("next") ?? "/", [searchParams]);

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });

      const payload = await response.json();

      if (!response.ok || !payload.ok) {
        setError(payload.message ?? "Неверный код");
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

  return (
    <main className="min-h-screen bg-blue-50 px-4 py-16">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-blue-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-blue-950">Подтверждение 2FA</h1>
        <p className="mt-2 text-sm text-blue-800/80">
          Введите код из приложения-аутентификатора.
        </p>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            pattern="[0-9]{6}"
            placeholder="000000"
            className="w-full rounded-lg border border-blue-200 px-3 py-2 text-center text-lg tracking-[0.2em] outline-none ring-blue-500 transition focus:ring"
            required
          />

          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {loading ? "Проверяем..." : "Подтвердить"}
          </button>
        </form>
      </div>
    </main>
  );
}
