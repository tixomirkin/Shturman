function requireEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is not set`);
  }

  return value;
}

export const authEnv = {
  get jwtAccessSecret() {
    return requireEnv("JWT_ACCESS_SECRET");
  },
  get jwtRefreshSecret() {
    return requireEnv("JWT_REFRESH_SECRET");
  },
  get encryptionKey() {
    return requireEnv("ENCRYPTION_KEY");
  },
  get rpId() {
    return requireEnv("RP_ID");
  },
  get rpOrigin() {
    return requireEnv("RP_ORIGIN");
  },
  get totpIssuer() {
    return requireEnv("TOTP_ISSUER");
  },
};
