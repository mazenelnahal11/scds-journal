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
        secureCookie: request.nextUrl.protocol === "https:",
      });
      if (typeof token?.sub === "string" && token.sub)
        return NextResponse.next();
    }
  } catch {
    /* Invalid or expired credentials return to sign-in. */
  }
  return NextResponse.redirect(new URL("/auth/login", request.url));
}

export const config = { matcher: ["/dashboard/:path*"] };
