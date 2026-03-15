import { readFile } from "node:fs/promises";

import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { users } from "@/db/schema";
import { getAvatarContentType, resolveAvatarPath } from "@/lib/user-avatars";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId } = await params;

  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: {
      avatarUrl: true,
    },
  });

  if (!user?.avatarUrl) {
    return NextResponse.json({ ok: false, message: "Аватар не найден" }, { status: 404 });
  }

  try {
    const buffer = await readFile(resolveAvatarPath(user.avatarUrl));

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "content-type": getAvatarContentType(user.avatarUrl),
        "cache-control": "private, max-age=60",
      },
    });
  } catch {
    return NextResponse.json({ ok: false, message: "Файл аватара недоступен" }, { status: 404 });
  }
}
