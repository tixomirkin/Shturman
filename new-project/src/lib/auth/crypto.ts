import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import { authEnv } from "@/lib/auth/env";

function getEncryptionKeyBuffer(): Buffer {
  return createHash("sha256").update(authEnv.encryptionKey).digest();
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function randomToken(size = 48): string {
  return randomBytes(size).toString("base64url");
}

export function encryptText(value: string): string {
  const key = getEncryptionKeyBuffer();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${iv.toString("base64")}:${encrypted.toString("base64")}:${tag.toString("base64")}`;
}

export function decryptText(value: string): string {
  const [ivBase64, encryptedBase64, tagBase64] = value.split(":");

  if (!ivBase64 || !encryptedBase64 || !tagBase64) {
    throw new Error("Invalid encrypted payload");
  }

  const key = getEncryptionKeyBuffer();
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivBase64, "base64")
  );

  decipher.setAuthTag(Buffer.from(tagBase64, "base64"));

  return Buffer.concat([
    decipher.update(Buffer.from(encryptedBase64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
