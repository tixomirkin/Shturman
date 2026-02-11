import { eq } from "drizzle-orm";

import { db } from "@/db";
import { passkeyCredentials } from "@/db/schema";
import { errorResponse, successResponse } from "@/lib/auth/http";
import { requireAccessClaims } from "@/lib/auth/route-guard";

export async function GET() {
  const claims = await requireAccessClaims();

  if (!claims) {
    return errorResponse("UNAUTHORIZED", "Требуется авторизация", 401);
  }

  const credentials = await db
    .select({
      id: passkeyCredentials.id,
      name: passkeyCredentials.name,
      deviceType: passkeyCredentials.deviceType,
      backedUp: passkeyCredentials.backedUp,
      createdAt: passkeyCredentials.createdAt,
      lastUsedAt: passkeyCredentials.lastUsedAt,
    })
    .from(passkeyCredentials)
    .where(eq(passkeyCredentials.userId, claims.sub));

  return successResponse(credentials);
}
