import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { userRoles, users } from "@/db/schema";
import type { AuthMethod, AuthSessionClaims } from "@/lib/auth/types";

export async function getUserForAuth(userId: string) {
  const user = await db.query.users.findFirst({
    where: and(eq(users.id, userId), eq(users.isActive, true)),
  });

  if (!user) {
    return null;
  }

  const rolesRows = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.userId, user.id));

  const roles = rolesRows.map((item) => item.role);

  return { user, roles };
}

export function buildAccessClaims(input: {
  userId: string;
  email: string;
  roles: string[];
  amr: AuthMethod[];
}): Omit<AuthSessionClaims, "jti"> {
  return {
    sub: input.userId,
    email: input.email,
    roles: input.roles,
    amr: input.amr,
  };
}
