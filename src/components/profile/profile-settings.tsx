"use client";

import { Camera, KeyRound, LoaderCircle } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  changeMyPassword,
  updateMyProfile,
  uploadMyAvatar,
} from "@/app/(protected)/learner/actions";
import { useCurrentUser } from "@/hooks/use-current-user";
import type { AuthUser } from "@/lib/auth/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/ui/user-avatar";

export function ProfileSettings({ initialUser }: { initialUser: AuthUser }) {
  const { user, refetch } = useCurrentUser();
  const resolvedUser = user ?? initialUser;
  const [isProfilePending, startProfileTransition] = useTransition();
  const [isAvatarPending, startAvatarTransition] = useTransition();
  const [isPasswordPending, startPasswordTransition] = useTransition();
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (avatarPreview) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const previewUrl = avatarPreview ?? resolvedUser.avatarUrl;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(320px,400px)_1fr]">
      <Card className="overflow-hidden border-border/70 bg-card/95">
        <div className="h-28 bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_22%,transparent),color-mix(in_oklab,var(--accent)_55%,white))]" />
        <CardContent className="-mt-12 space-y-5 pb-6">
          <div className="flex items-end gap-4">
            <div className="relative">
              <UserAvatar
                fullName={resolvedUser.fullName}
                avatarUrl={previewUrl}
                className="size-24 rounded-3xl border-4 border-background bg-card text-xl shadow-lg"
              />
              <label
                htmlFor="avatar-upload"
                className="absolute -right-2 -bottom-2 flex size-10 cursor-pointer items-center justify-center rounded-2xl border border-border bg-background shadow-sm transition-colors hover:bg-accent"
              >
                <Camera className="size-4" />
                <span className="sr-only">Загрузить аватар</span>
              </label>
            </div>
            <div className="min-w-0 space-y-1 pb-1">
              <h1 className="text-2xl font-semibold">{resolvedUser.fullName}</h1>
              <p className="truncate text-sm text-muted-foreground">{resolvedUser.email}</p>
              <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                {resolvedUser.roles.join(" / ")}
              </p>
            </div>
          </div>

          <form
            className="space-y-3"
            action={(formData) => {
              const file = formData.get("avatar");

              startAvatarTransition(async () => {
                const result = await uploadMyAvatar(formData);

                if (!result.ok) {
                  toast.error(result.message);
                  return;
                }

                if (file instanceof File && file.size > 0) {
                  setAvatarPreview(null);
                }

                await refetch();
                toast.success(result.message);
              });
            }}
          >
            <input
              id="avatar-upload"
              name="avatar"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];

                setAvatarPreview((current) => {
                  if (current) {
                    URL.revokeObjectURL(current);
                  }

                  return file ? URL.createObjectURL(file) : null;
                });
              }}
            />
            <div className="rounded-2xl border border-dashed border-border/70 bg-muted/30 p-4 text-sm text-muted-foreground">
              Поддерживаются JPG, PNG, WEBP и GIF до 5 МБ.
            </div>
            <Button type="submit" className="w-full rounded-xl" disabled={isAvatarPending}>
              {isAvatarPending ? <LoaderCircle className="size-4 animate-spin" /> : <Camera className="size-4" />}
              Обновить аватар
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <Card className="border-border/70 bg-card/95">
          <CardHeader>
            <CardTitle>Основные данные</CardTitle>
            <CardDescription>Обновите имя и адрес электронной почты, которые видят участники системы.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              action={(formData) => {
                startProfileTransition(async () => {
                  const result = await updateMyProfile({
                    fullName: String(formData.get("fullName") ?? ""),
                    email: String(formData.get("email") ?? ""),
                  });

                  if (!result.ok) {
                    toast.error(result.message);
                    return;
                  }

                  await refetch();
                  toast.success(result.message);
                });
              }}
            >
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fullName">ФИО</Label>
                  <Input
                    id="fullName"
                    name="fullName"
                    defaultValue={resolvedUser.fullName}
                    className="rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    defaultValue={resolvedUser.email}
                    className="rounded-xl"
                    required
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" className="rounded-xl" disabled={isProfilePending}>
                  {isProfilePending ? <LoaderCircle className="size-4 animate-spin" /> : null}
                  Сохранить профиль
                </Button>

                <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
                  <DialogTrigger asChild>
                    <Button type="button" variant="outline" className="rounded-xl">
                      <KeyRound className="size-4" />
                      Сменить пароль
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Смена пароля</DialogTitle>
                      <DialogDescription>
                        Введите текущий пароль и задайте новый для входа в систему.
                      </DialogDescription>
                    </DialogHeader>
                    <form
                      className="space-y-4"
                      action={(formData) => {
                        startPasswordTransition(async () => {
                          const result = await changeMyPassword({
                            currentPassword: String(formData.get("currentPassword") ?? ""),
                            newPassword: String(formData.get("newPassword") ?? ""),
                            confirmPassword: String(formData.get("confirmPassword") ?? ""),
                          });

                          if (!result.ok) {
                            toast.error(result.message);
                            return;
                          }

                          setPasswordDialogOpen(false);
                          toast.success(result.message);
                        });
                      }}
                    >
                      <div className="space-y-2">
                        <Label htmlFor="currentPassword">Текущий пароль</Label>
                        <Input id="currentPassword" name="currentPassword" type="password" className="rounded-xl" required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="newPassword">Новый пароль</Label>
                        <Input id="newPassword" name="newPassword" type="password" className="rounded-xl" required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword">Подтверждение</Label>
                        <Input id="confirmPassword" name="confirmPassword" type="password" className="rounded-xl" required />
                      </div>
                      <Button type="submit" className="w-full rounded-xl" disabled={isPasswordPending}>
                        {isPasswordPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
                        Обновить пароль
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/95">
          <CardHeader>
            <CardTitle>Безопасность</CardTitle>
            <CardDescription>Краткая информация о доступе к аккаунту.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
              <p className="text-sm font-medium">Двухфакторная защита</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {resolvedUser.security.twoFactorEnabled ? "Включена" : "Выключена"}
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
              <p className="text-sm font-medium">Passkeys</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Подключено ключей: {resolvedUser.security.passkeysCount}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
