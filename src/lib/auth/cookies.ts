import { NextResponse } from "next/server";

import {
  ACCESS_COOKIE_NAME,
  ACCESS_TTL_MINUTES,
  REFRESH_COOKIE_NAME,
  REFRESH_TTL_DAYS,
  TWO_FACTOR_COOKIE_NAME,
} from "@/lib/auth/constants";

function isSecureCookie(): boolean {
  return process.env.NODE_ENV !== "development";
}

export function setAccessCookie(response: NextResponse, token: string) {
  response.cookies.set(ACCESS_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: ACCESS_TTL_MINUTES * 60,
  });
}

export function setRefreshCookie(response: NextResponse, token: string) {
  response.cookies.set(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60,
  });
}

export function setTwoFactorCookie(response: NextResponse, token: string) {
  response.cookies.set(TWO_FACTOR_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: 10 * 60,
  });
}

export function clearAuthCookies(response: NextResponse) {
  for (const name of [ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME, TWO_FACTOR_COOKIE_NAME]) {
    response.cookies.set(name, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureCookie(),
      path: "/",
      maxAge: 0,
    });
  }
}

export function clearTwoFactorCookie(response: NextResponse) {
  response.cookies.set(TWO_FACTOR_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}
