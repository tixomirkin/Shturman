"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/hooks/use-current-user";

export function SignOutButton() {
  const router = useRouter();
  const { signOut } = useCurrentUser();

  return (
    <Button
      variant="outline"
      onClick={async () => {
        await signOut();
        router.push("/auth/sign-in");
        router.refresh();
      }}
    >
      <LogOut className="size-4" />
      Выйти
    </Button>
  );
}
