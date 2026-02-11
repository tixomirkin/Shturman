"use client";

import { startRegistration } from "@simplewebauthn/browser";
import Image from "next/image";
import { useEffect, useState } from "react";

import { useCurrentUser } from "@/hooks/use-current-user";

type PasskeyDevice = {
  id: string;
  name: string | null;
  deviceType: string | null;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
};

export default function SecurityPage() {
  const { user, isLoading, isAuthenticated, refetch } = useCurrentUser();
  const [totpCode, setTotpCode] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [passkeys, setPasskeys] = useState<PasskeyDevice[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadPasskeys() {
      const response = await fetch("/api/auth/passkeys");
      if (!response.ok) {
        return;
      }
      const payload = await response.json();
      setPasskeys(payload.data ?? []);
    }

    void loadPasskeys();
  }, []);

  if (isLoading) {
    return <main className="p-8">Загрузка...</main>;
  }

  if (!isAuthenticated || !user) {
    return (
      <main className="p-8 text-sm text-zinc-700">
        Для управления безопасностью необходимо войти в систему.
      </main>
    );
  }

  async function setupTwoFactor() {
    setMessage(null);
    const response = await fetch("/api/auth/2fa/setup", { method: "POST" });
    const payload = await response.json();

    if (!response.ok || !payload.ok) {
      setMessage(payload.message ?? "Не удалось настроить 2FA");
      return;
    }

    setQrDataUrl(payload.data.qrDataUrl);
    setBackupCodes(payload.data.backupCodes ?? []);
    setMessage("Сканируйте QR и подтвердите кодом ниже.");
  }

  async function confirmTwoFactor() {
    setMessage(null);
    const response = await fetch("/api/auth/2fa/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: totpCode }),
    });

    const payload = await response.json();

    if (!response.ok || !payload.ok) {
      setMessage(payload.message ?? "Не удалось подтвердить 2FA");
      return;
    }

    setMessage("2FA включена");
    setTotpCode("");
    await refetch();
  }

  async function disableTwoFactor() {
    setMessage(null);
    const response = await fetch("/api/auth/2fa/disable", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: disablePassword }),
    });

    const payload = await response.json();

    if (!response.ok || !payload.ok) {
      setMessage(payload.message ?? "Не удалось отключить 2FA");
      return;
    }

    setDisablePassword("");
    setMessage("2FA отключена");
    await refetch();
  }

  async function addPasskey() {
    setMessage(null);

    const optionsRes = await fetch("/api/auth/passkeys/register/options", {
      method: "POST",
    });

    const optionsPayload = await optionsRes.json();

    if (!optionsRes.ok || !optionsPayload.ok) {
      setMessage(optionsPayload.message ?? "Не удалось начать регистрацию passkey");
      return;
    }

    const registration = await startRegistration(optionsPayload.data);

    const verifyRes = await fetch("/api/auth/passkeys/register/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ credential: registration, name: "My Passkey" }),
    });

    const verifyPayload = await verifyRes.json();

    if (!verifyRes.ok || !verifyPayload.ok) {
      setMessage(verifyPayload.message ?? "Не удалось сохранить passkey");
      return;
    }

    const listRes = await fetch("/api/auth/passkeys");
    const listPayload = await listRes.json();
    setPasskeys(listPayload.data ?? []);
    setMessage("Passkey добавлен");
    await refetch();
  }

  async function deletePasskey(id: string) {
    const response = await fetch(`/api/auth/passkeys/${id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      setMessage("Не удалось удалить passkey");
      return;
    }

    setPasskeys((prev) => prev.filter((item) => item.id !== id));
    await refetch();
  }

  return (
    <main className="min-h-screen bg-blue-50 px-4 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-3xl font-semibold text-blue-950">Безопасность аккаунта</h1>

        <section className="rounded-xl border border-blue-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-blue-900">Двухфакторная авторизация (TOTP)</h2>
          <p className="mt-1 text-sm text-blue-800/80">
            Статус: {user.security.twoFactorEnabled ? "включена" : "выключена"}
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={setupTwoFactor}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Настроить/обновить 2FA
            </button>
          </div>

          {qrDataUrl ? (
            <div className="mt-4 space-y-3">
              <Image
                src={qrDataUrl}
                alt="TOTP QR"
                width={176}
                height={176}
                unoptimized
                className="h-44 w-44 rounded-md border border-blue-200"
              />
              <input
                value={totpCode}
                onChange={(event) => setTotpCode(event.target.value)}
                placeholder="Код из приложения"
                className="w-full max-w-xs rounded-lg border border-blue-200 px-3 py-2 text-sm"
              />
              <button
                onClick={confirmTwoFactor}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Подтвердить 2FA
              </button>
            </div>
          ) : null}

          {backupCodes.length > 0 ? (
            <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-3">
              <p className="text-sm font-medium text-blue-900">Backup коды:</p>
              <p className="mt-1 text-sm text-blue-800">{backupCodes.join(" ")}</p>
            </div>
          ) : null}

          {user.security.twoFactorEnabled ? (
            <div className="mt-4 space-y-2">
              <input
                type="password"
                value={disablePassword}
                onChange={(event) => setDisablePassword(event.target.value)}
                placeholder="Пароль для отключения 2FA"
                className="w-full max-w-xs rounded-lg border border-blue-200 px-3 py-2 text-sm"
              />
              <button
                onClick={disableTwoFactor}
                className="rounded-lg border border-blue-300 px-4 py-2 text-sm text-blue-800 hover:bg-blue-100"
              >
                Отключить 2FA
              </button>
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-blue-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-blue-900">Passkeys</h2>
          <button
            onClick={addPasskey}
            className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Добавить passkey
          </button>

          <ul className="mt-4 space-y-2">
            {passkeys.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-blue-100 px-3 py-2"
              >
                <div>
                  <p className="text-sm font-medium text-blue-950">{item.name ?? "Passkey"}</p>
                  <p className="text-xs text-blue-700/80">
                    {item.deviceType ?? "unknown"} • {item.backedUp ? "synced" : "local"}
                  </p>
                </div>
                <button
                  onClick={() => deletePasskey(item.id)}
                  className="text-xs text-red-600 hover:text-red-700"
                >
                  Удалить
                </button>
              </li>
            ))}
          </ul>
        </section>

        {message ? <p className="text-sm text-blue-900">{message}</p> : null}
      </div>
    </main>
  );
}
