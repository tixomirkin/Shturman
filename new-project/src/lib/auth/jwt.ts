import { randomUUID } from "node:crypto";

import { jwtVerify, SignJWT } from "jose";

import { ACCESS_TTL_MINUTES, TWO_FACTOR_TTL_MINUTES } from "@/lib/auth/constants";
import { authEnv } from "@/lib/auth/env";
import type { AuthSessionClaims, TwoFactorClaims } from "@/lib/auth/types";

function getAccessSecret() {
  return new TextEncoder().encode(authEnv.jwtAccessSecret);
}

function getRefreshSecret() {
  return new TextEncoder().encode(authEnv.jwtRefreshSecret);
}

export async function signAccessToken(claims: Omit<AuthSessionClaims, "jti">) {
  return new SignJWT({ ...claims, jti: randomUUID() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_MINUTES}m`)
    .sign(getAccessSecret());
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, getAccessSecret());
  return payload as unknown as AuthSessionClaims;
}

export async function signTwoFactorToken(claims: TwoFactorClaims) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${TWO_FACTOR_TTL_MINUTES}m`)
    .sign(getRefreshSecret());
}

export async function verifyTwoFactorToken(token: string) {
  const { payload } = await jwtVerify(token, getRefreshSecret());
  return payload as unknown as TwoFactorClaims;
}
