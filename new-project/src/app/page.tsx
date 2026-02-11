"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/hooks/use-current-user";

export default function Home() {
  const router = useRouter();
  const { user, isLoading, signOut } = useCurrentUser();

  async function handleSignOut() {
    await signOut();
    router.push("/auth/sign-in");
    router.refresh();
  }

  if (isLoading) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center px-4 py-10 sm:px-6">
        <Card className="w-full border-border/60 bg-card/85 backdrop-blur">
          <CardHeader className="space-y-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-80" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-10 w-44" />
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center px-4 py-10 sm:px-6">
      <Card className="w-full border-border/60 bg-card/85 shadow-xl shadow-primary/10 backdrop-blur">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <Badge variant="secondary" className="rounded-full px-3 py-1 text-xs tracking-wide">
              Secure Learning Platform
            </Badge>
            <CardTitle className="text-3xl leading-tight font-semibold sm:text-4xl">
              Shturman (Штурман)
            </CardTitle>
            <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
              Защищенный вход с JWT, Passkeys и TOTP для единой LMS-платформы.
            </p>
          </div>
          <Button variant="outline" onClick={handleSignOut}>
            Выйти
          </Button>
        </CardHeader>

        <CardContent className="space-y-6">
          <Card className="border-border/70 bg-secondary/55">
            <CardContent className="space-y-2 pt-6">
              <p className="flex items-center gap-2 text-sm">
                <UserRound className="size-4 text-primary" />
                Пользователь: <span className="font-medium">{user?.fullName}</span> ({user?.email})
              </p>
              <p className="text-sm text-muted-foreground">Роли: {user?.roles.join(", ") || "—"}</p>
            </CardContent>
          </Card>

          <Separator />

          <div className="flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link href="/auth/security" className="inline-flex items-center gap-2">
                <ShieldCheck className="size-4" />
                Настройки безопасности
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
