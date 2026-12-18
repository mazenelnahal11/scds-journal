import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

/** Redirect anonymous dashboard requests before streaming the page shell. */
export async function middleware(request: NextRequest) {
  try {
    const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
    if (secret) {
      const token = await getToken({
        req: request,
        secret,
        secureCookie: process.env.NEXTAUTH_URL?.startsWith("https://") ?? request.nextUrl.protocol === "https:",
      });
      if (typeof token?.sub === "string" && token.sub)
        return NextResponse.next();
    }
  } catch {
    /* Invalid or expired credentials return to sign-in. */
  }
  const login = new URL("/auth/login", process.env.NEXTAUTH_URL || request.url);
  login.searchParams.set("returnTo", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/dashboard/:path*"], runtime: "nodejs" };
