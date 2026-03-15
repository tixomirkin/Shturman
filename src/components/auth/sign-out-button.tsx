"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/hooks/use-current-user";

export function SignOutButton({
  hideLabel = false,
  ...props
}: ComponentProps<typeof Button> & { hideLabel?: boolean }) {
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
      {...props}
    >
      <LogOut className="size-4" />
      {hideLabel ? <span className="sr-only">Выйти</span> : "Выйти"}
    </Button>
  );
}
