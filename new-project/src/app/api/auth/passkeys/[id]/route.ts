import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";

import { db } from "@/db";
import { passkeyCredentials } from "@/db/schema";
import { errorResponse, successResponse } from "@/lib/auth/http";
import { requireAccessClaims } from "@/lib/auth/route-guard";

type Params = {
  params: Promise<{ id: string }>;
};

export async function DELETE(_request: NextRequest, { params }: Params) {
  const claims = await requireAccessClaims();

  if (!claims) {
    return errorResponse("UNAUTHORIZED", "Требуется авторизация", 401);
  }

  const { id } = await params;

  await db
    .delete(passkeyCredentials)
    .where(and(eq(passkeyCredentials.id, id), eq(passkeyCredentials.userId, claims.sub)));

  return successResponse({ deleted: true });
}
