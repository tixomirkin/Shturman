"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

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
    return <main className="p-8">Загрузка...</main>;
  }

  return (
    <main className="min-h-screen bg-blue-50 px-6 py-16 text-zinc-900">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 rounded-2xl border border-blue-200 bg-white p-8 shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold text-blue-950">Shturman (Штурман)</h1>
            <p className="mt-2 text-sm text-blue-800/80">
              Защищенный вход с JWT, Passkeys и TOTP для единой LMS-платформы.
            </p>
          </div>

          <button
            onClick={handleSignOut}
            className="rounded-lg border border-blue-300 px-4 py-2 text-sm text-blue-800 hover:bg-blue-100"
          >
            Выйти
          </button>
        </header>

        <section className="rounded-xl border border-blue-100 bg-blue-50/60 p-5">
          <p className="text-sm text-blue-900">
            Пользователь: <span className="font-medium">{user?.fullName}</span> ({user?.email})
          </p>
          <p className="mt-1 text-sm text-blue-900">Роли: {user?.roles.join(", ") || "—"}</p>
        </section>

        <section className="flex flex-wrap gap-3">
          <Link
            href="/auth/security"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Настройки безопасности
          </Link>
        </section>
      </div>
    </main>
  );
}
