import QRCode from "qrcode";

import { db } from "@/db";
import { totpSecrets } from "@/db/schema";
import { encryptText, randomToken, sha256Hex } from "@/lib/auth/crypto";
import { errorResponse, successResponse } from "@/lib/auth/http";
import { requireAccessClaims } from "@/lib/auth/route-guard";
import { createTotpSetup } from "@/lib/auth/totp";

function createBackupCodes(): string[] {
  return Array.from({ length: 8 }, () => randomToken(6).toUpperCase());
}

export async function POST() {
  const claims = await requireAccessClaims();

  if (!claims) {
    return errorResponse("UNAUTHORIZED", "Требуется авторизация", 401);
  }

  const { secret, otpauthUri } = createTotpSetup(claims.email);
  const backupCodes = createBackupCodes();

  await db
    .insert(totpSecrets)
    .values({
      userId: claims.sub,
      secretEncrypted: encryptText(secret),
      backupCodesHashes: backupCodes.map((code) => sha256Hex(code)),
    })
    .onConflictDoUpdate({
      target: totpSecrets.userId,
      set: {
        secretEncrypted: encryptText(secret),
        backupCodesHashes: backupCodes.map((code) => sha256Hex(code)),
        updatedAt: new Date(),
      },
    });

  const qrDataUrl = await QRCode.toDataURL(otpauthUri);

  return successResponse({
    otpauthUri,
    qrDataUrl,
    backupCodes,
  });
}
