import { NextResponse, type NextRequest } from "next/server";
import { authConfigured, getAuth } from "./lib/auth/server";
/** The route group that needs a session. Kept beside the folders in app/(protected). */
const workspace = [
  "/accounts",
  "/budgets",
  "/categories",
  "/dashboard",
  "/onboarding",
  "/settings",
  "/transactions",
  "/transfers",
];
const needsSession = (path: string) =>
  workspace.some((p) => path === p || path.startsWith(`${p}/`));
export async function proxy(request: NextRequest) {
  if (!authConfigured()) {
    if (request.nextUrl.pathname.startsWith("/auth/"))
      return NextResponse.redirect(
        new URL("/login?configuration=missing", request.url),
      );
    return NextResponse.next();
  }
  const answer = await getAuth().middleware(request);
  // A protected page answers with a real redirect, decided before anything is rendered. The
  // layout's own redirect() runs after the response has begun streaming, so Next can only add a
  // client-side marker and the URL answers 200 with no Location: cacheable, and a blank page for
  // a visitor without JavaScript. The layout keeps its check as the last word.
  if (needsSession(request.nextUrl.pathname) && !(await getAuth().getSession(request))) {
    const login = NextResponse.redirect(new URL("/login", request.url));
    // Carry anything the auth middleware set, such as a refreshed session cookie.
    for (const cookie of answer.cookies.getAll()) login.cookies.set(cookie);
    // A protected address must not be kept by a cache and handed to someone else.
    login.headers.set("Cache-Control", "no-store");
    return login;
  }
  return answer;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
