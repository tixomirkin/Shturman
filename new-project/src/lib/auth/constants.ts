const COOKIE_PREFIX =
  process.env.NODE_ENV === "production" ? "__Host-shturman" : "shturman";

export const ACCESS_COOKIE_NAME = `${COOKIE_PREFIX}_access`;
export const REFRESH_COOKIE_NAME = `${COOKIE_PREFIX}_refresh`;
export const TWO_FACTOR_COOKIE_NAME = `${COOKIE_PREFIX}_2fa`;

export const ACCESS_TTL_MINUTES = Number(process.env.JWT_ACCESS_TTL_MINUTES ?? 15);
export const REFRESH_TTL_DAYS = Number(process.env.JWT_REFRESH_TTL_DAYS ?? 30);
export const TWO_FACTOR_TTL_MINUTES = 10;
