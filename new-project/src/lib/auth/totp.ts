import { generateSecret, generateURI, verifySync } from "otplib";

import { authEnv } from "@/lib/auth/env";

export function createTotpSetup(email: string) {
  const secret = generateSecret();
  const otpauthUri = generateURI({
    label: email,
    issuer: authEnv.totpIssuer,
    secret,
    strategy: "totp",
  });

  return { secret, otpauthUri };
}

export function verifyTotpToken(token: string, secret: string): boolean {
  const result = verifySync({ token, secret, strategy: "totp" });
  return result.valid;
}
