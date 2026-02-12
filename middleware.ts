import { NextRequest, NextResponse } from "next/server";

import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from "@/lib/auth/constants";
import { verifyAccessToken } from "@/lib/auth/jwt";

function redirectToSignIn(request: NextRequest) {
  const signInUrl = new URL("/auth/sign-in", request.url);
  signInUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(signInUrl);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/auth") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon.ico")
  ) {
    return NextResponse.next();
  }

  const access = request.cookies.get(ACCESS_COOKIE_NAME)?.value;

  if (access) {
    try {
      await verifyAccessToken(access);
      return NextResponse.next();
    } catch {
      // fallback to refresh flow
    }
  }

  const refresh = request.cookies.get(REFRESH_COOKIE_NAME)?.value;

  if (refresh) {
    const refreshUrl = new URL("/auth/refresh", request.url);
    refreshUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(refreshUrl);
  }

  return redirectToSignIn(request);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
