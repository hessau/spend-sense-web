import { NextResponse, type NextRequest } from "next/server";
import { authConfigured, getAuth } from "./lib/auth/server";
export async function proxy(request: NextRequest) {
  if (!authConfigured()) {
    if (request.nextUrl.pathname.startsWith("/auth/"))
      return NextResponse.redirect(
        new URL("/login?configuration=missing", request.url),
      );
    return NextResponse.next();
  }
  return getAuth().middleware(request);
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
