"use client";

import Image from "next/image";

import { cn } from "@/lib/utils";

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function UserAvatar({
  fullName,
  avatarUrl,
  className,
  initialsClassName,
}: {
  fullName: string;
  avatarUrl?: string | null;
  className?: string;
  initialsClassName?: string;
}) {
  const initials = getInitials(fullName) || "U";

  return (
    <div
      className={cn(
        "relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-primary/10 text-sm font-semibold text-primary",
        className
      )}
    >
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt={fullName}
          fill
          sizes="64px"
          className="object-cover"
        />
      ) : (
        <span className={cn("leading-none", initialsClassName)}>{initials}</span>
      )}
    </div>
  );
}
