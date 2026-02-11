export const ACCESS_COOKIE_NAME = "__Host-shturman_access";
export const REFRESH_COOKIE_NAME = "__Host-shturman_refresh";
export const TWO_FACTOR_COOKIE_NAME = "__Host-shturman_2fa";

export const ACCESS_TTL_MINUTES = Number(process.env.JWT_ACCESS_TTL_MINUTES ?? 15);
export const REFRESH_TTL_DAYS = Number(process.env.JWT_REFRESH_TTL_DAYS ?? 30);
export const TWO_FACTOR_TTL_MINUTES = 10;
