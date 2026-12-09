import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token";

// Optimistic route protection: a valid session cookie is required everywhere
// except the public pages below. Pages and actions still re-check with requireUser().

const PUBLIC_EXACT = new Set(["/", "/login", "/signup", "/design", "/offline", "/manifest.webmanifest", "/sw.js", "/favicon.ico"]);
const PUBLIC_PREFIXES = ["/join/", "/icons/", "/api/certificate/"];

function isPublicPath(pathname: string) {
  return PUBLIC_EXACT.has(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicPath(pathname)) return NextResponse.next();

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  const login = new URL("/login", request.url);
  login.searchParams.set("next", `${pathname}${search}`);
  const res = NextResponse.redirect(login);
  // Drop a stale or forged cookie so the login page starts clean
  if (request.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
  return res;
}

export const config = {
  // Skip Next internals and static files with an extension (images, fonts, etc.)
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?|txt|xml)$).*)"],
};
