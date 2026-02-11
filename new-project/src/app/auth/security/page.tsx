"use client";

import { startRegistration } from "@simplewebauthn/browser";
import {
  Fingerprint,
  KeyRound,
  LoaderCircle,
  QrCode,
  Shield,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrentUser } from "@/hooks/use-current-user";
import { authFetch } from "@/lib/auth/client";
import { parseApiError } from "@/lib/auth/parse-api-error";

type PasskeyDevice = {
  id: string;
  name: string | null;
  deviceType: string | null;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
};

type ApiPayload<T> = {
  ok: boolean;
  data?: T;
  message?: string;
};

type BannerState = {
  variant: "default" | "destructive";
  text: string;
} | null;

export default function SecurityPage() {
  const { user, isLoading, isAuthenticated, refetch } = useCurrentUser();

  const [totpCode, setTotpCode] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [passkeys, setPasskeys] = useState<PasskeyDevice[]>([]);
  const [banner, setBanner] = useState<BannerState>(null);
  const [isPasskeysLoading, setIsPasskeysLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const isBusy = useCallback(
    (key: string) => busyAction !== null && busyAction === key,
    [busyAction]
  );

  const canLoadSecurityData = useMemo(
    () => Boolean(isAuthenticated && user),
    [isAuthenticated, user]
  );

  const loadPasskeys = useCallback(async () => {
    if (!canLoadSecurityData) {
      setPasskeys([]);
      return;
    }

    setIsPasskeysLoading(true);

    try {
      const response = await authFetch("/api/auth/passkeys");

      if (!response.ok) {
        const parsed = await parseApiError(response, "Не удалось получить список passkeys");
        setBanner({ variant: "destructive", text: parsed.message });
        return;
      }

      const payload = (await response.json()) as ApiPayload<PasskeyDevice[]>;
      setPasskeys(payload.data ?? []);
    } finally {
      setIsPasskeysLoading(false);
    }
  }, [canLoadSecurityData]);

  useEffect(() => {
    if (!canLoadSecurityData) {
      return;
    }

    void loadPasskeys();
  }, [canLoadSecurityData, loadPasskeys]);

  async function runAction(key: string, action: () => Promise<void>) {
    if (busyAction) {
      return;
    }

    setBanner(null);
    setBusyAction(key);

    try {
      await action();
    } catch {
      setBanner({ variant: "destructive", text: "Ошибка сети. Повторите попытку." });
    } finally {
      setBusyAction(null);
    }
  }

  async function setupTwoFactor() {
    await runAction("setup-2fa", async () => {
      const response = await authFetch("/api/auth/2fa/setup", { method: "POST" });

      if (!response.ok) {
        const parsed = await parseApiError(response, "Не удалось настроить 2FA");
        setBanner({ variant: "destructive", text: parsed.message });
        return;
      }

      const payload = (await response.json()) as ApiPayload<{
        qrDataUrl: string;
        backupCodes: string[];
      }>;

      setQrDataUrl(payload.data?.qrDataUrl ?? null);
      setBackupCodes(payload.data?.backupCodes ?? []);
      setBanner({ variant: "default", text: "Сканируйте QR и подтвердите кодом ниже." });
      toast.success("Новые данные 2FA подготовлены");
    });
  }

  async function confirmTwoFactor() {
    await runAction("confirm-2fa", async () => {
      const response = await authFetch("/api/auth/2fa/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: totpCode }),
      });

      if (!response.ok) {
        const parsed = await parseApiError(response, "Не удалось подтвердить 2FA");
        setBanner({ variant: "destructive", text: parsed.message });
        return;
      }

      setTotpCode("");
      setBanner({ variant: "default", text: "2FA включена" });
      toast.success("2FA включена");
      await refetch();
    });
  }

  async function disableTwoFactor() {
    await runAction("disable-2fa", async () => {
      const response = await authFetch("/api/auth/2fa/disable", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: disablePassword }),
      });

      if (!response.ok) {
        const parsed = await parseApiError(response, "Не удалось отключить 2FA");
        setBanner({ variant: "destructive", text: parsed.message });
        return;
      }

      setDisablePassword("");
      setBanner({ variant: "default", text: "2FA отключена" });
      toast.success("2FA отключена");
      await refetch();
    });
  }

  async function addPasskey() {
    await runAction("add-passkey", async () => {
      const optionsRes = await authFetch("/api/auth/passkeys/register/options", {
        method: "POST",
      });

      if (!optionsRes.ok) {
        const parsed = await parseApiError(optionsRes, "Не удалось начать регистрацию passkey");
        setBanner({ variant: "destructive", text: parsed.message });
        return;
      }

      const optionsPayload = (await optionsRes.json()) as ApiPayload<Record<string, unknown>>;

      if (!optionsPayload.ok || !optionsPayload.data) {
        setBanner({ variant: "destructive", text: optionsPayload.message ?? "Некорректные данные" });
        return;
      }

      const registration = await startRegistration({
        optionsJSON: optionsPayload.data as unknown as Parameters<
          typeof startRegistration
        >[0]["optionsJSON"],
      });

      const verifyRes = await authFetch("/api/auth/passkeys/register/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ credential: registration, name: "My Passkey" }),
      });

      if (!verifyRes.ok) {
        const parsed = await parseApiError(verifyRes, "Не удалось сохранить passkey");
        setBanner({ variant: "destructive", text: parsed.message });
        return;
      }

      await loadPasskeys();
      await refetch();
      setBanner({ variant: "default", text: "Passkey добавлен" });
      toast.success("Passkey добавлен");
    });
  }

  async function deletePasskey(id: string) {
    await runAction(`delete-passkey-${id}`, async () => {
      const response = await authFetch(`/api/auth/passkeys/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const parsed = await parseApiError(response, "Не удалось удалить passkey");
        setBanner({ variant: "destructive", text: parsed.message });
        return;
      }

      setPasskeys((prev) => prev.filter((item) => item.id !== id));
      await refetch();
      toast.success("Passkey удален");
    });
  }

  if (isLoading) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-5xl px-4 py-10 sm:px-6">
        <Card className="w-full border-border/60 bg-card/90">
          <CardHeader>
            <Skeleton className="h-7 w-60" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-40 w-full" />
          </CardContent>
        </Card>
      </main>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-xl items-center px-4 py-10">
        <Card className="w-full border-border/60 bg-card/90">
          <CardHeader>
            <CardTitle>Требуется авторизация</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Для управления настройками безопасности необходимо войти в систему.
            </p>
            <Button asChild>
              <Link href="/auth/sign-in">Перейти ко входу</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl px-4 py-10 sm:px-6">
      <Card className="w-full border-border/60 bg-card/90 shadow-xl shadow-primary/10 backdrop-blur">
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-3xl">Безопасность аккаунта</CardTitle>
            <Badge variant={user.security.twoFactorEnabled ? "default" : "secondary"}>
              <Shield className="size-4" />
              2FA {user.security.twoFactorEnabled ? "включена" : "выключена"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Управление TOTP и Passkeys. Все операции работают через защищенные `/api/auth/*` endpoint-ы.
          </p>
        </CardHeader>

        <CardContent className="space-y-5">
          {banner ? (
            <Alert variant={banner.variant}>
              <AlertDescription>{banner.text}</AlertDescription>
            </Alert>
          ) : null}

          <Tabs defaultValue="totp">
            <TabsList>
              <TabsTrigger value="totp">
                <ShieldCheck className="size-4" />
                TOTP (2FA)
              </TabsTrigger>
              <TabsTrigger value="passkeys">
                <Fingerprint className="size-4" />
                Passkeys
              </TabsTrigger>
            </TabsList>

            <TabsContent value="totp" className="mt-4">
              <Card className="border-border/70 bg-secondary/40">
                <CardHeader className="space-y-2">
                  <CardTitle className="text-xl">Двухфакторная авторизация</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Настройте приложение-аутентификатор и используйте резервные коды.
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button onClick={setupTwoFactor} disabled={Boolean(busyAction)}>
                    {isBusy("setup-2fa") ? <LoaderCircle className="size-4 animate-spin" /> : <QrCode className="size-4" />}
                    Настроить/обновить 2FA
                  </Button>

                  {qrDataUrl ? (
                    <div className="space-y-3 rounded-lg border border-border/60 bg-card/80 p-4">
                      <Image
                        src={qrDataUrl}
                        alt="TOTP QR"
                        width={176}
                        height={176}
                        unoptimized
                        className="h-44 w-44 rounded-md border border-border/60"
                      />
                      <div className="max-w-xs space-y-2">
                        <Label htmlFor="totp-code">Код из приложения</Label>
                        <Input
                          id="totp-code"
                          value={totpCode}
                          onChange={(event) => setTotpCode(event.target.value)}
                          placeholder="000000"
                        />
                      </div>
                      <Button onClick={confirmTwoFactor} disabled={Boolean(busyAction)}>
                        {isBusy("confirm-2fa") ? <LoaderCircle className="size-4 animate-spin" /> : null}
                        Подтвердить 2FA
                      </Button>
                    </div>
                  ) : null}

                  {backupCodes.length > 0 ? (
                    <Card className="border-border/70 bg-muted/50">
                      <CardHeader>
                        <CardTitle className="text-base">Backup коды</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm leading-relaxed">{backupCodes.join(" ")}</p>
                      </CardContent>
                    </Card>
                  ) : null}

                  {user.security.twoFactorEnabled ? (
                    <>
                      <Separator />
                      <div className="space-y-3">
                        <div className="max-w-xs space-y-2">
                          <Label htmlFor="disable-password">Пароль для отключения 2FA</Label>
                          <Input
                            id="disable-password"
                            type="password"
                            value={disablePassword}
                            onChange={(event) => setDisablePassword(event.target.value)}
                          />
                        </div>
                        <Button
                          variant="outline"
                          onClick={disableTwoFactor}
                          disabled={Boolean(busyAction)}
                        >
                          {isBusy("disable-2fa") ? <LoaderCircle className="size-4 animate-spin" /> : null}
                          Отключить 2FA
                        </Button>
                      </div>
                    </>
                  ) : null}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="passkeys" className="mt-4 space-y-4">
              <Card className="border-border/70 bg-secondary/40">
                <CardHeader>
                  <CardTitle className="text-xl">Passkeys</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button onClick={addPasskey} disabled={Boolean(busyAction)}>
                    {isBusy("add-passkey") ? <LoaderCircle className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                    Добавить passkey
                  </Button>

                  {isPasskeysLoading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-16 w-full" />
                    </div>
                  ) : passkeys.length > 0 ? (
                    <div className="space-y-2">
                      {passkeys.map((item) => (
                        <Card key={item.id} className="border-border/60 bg-card/85">
                          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
                            <div className="space-y-1">
                              <p className="text-sm font-medium">{item.name ?? "Passkey"}</p>
                              <p className="text-xs text-muted-foreground">
                                {(item.deviceType ?? "unknown").toLowerCase()} • {item.backedUp ? "synced" : "local"}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Создан: {new Date(item.createdAt).toLocaleString("ru-RU")}
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                void deletePasskey(item.id);
                              }}
                              disabled={Boolean(busyAction)}
                            >
                              {isBusy(`delete-passkey-${item.id}`) ? (
                                <LoaderCircle className="size-4 animate-spin" />
                              ) : (
                                <Trash2 className="size-4 text-destructive" />
                              )}
                              Удалить
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">У вас пока нет зарегистрированных passkeys.</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </main>
  );
}
