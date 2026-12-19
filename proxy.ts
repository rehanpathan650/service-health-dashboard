import { NextResponse, type NextRequest } from "next/server";
import { accessProblem, sessionFromRequest } from "@/lib/auth";

const PUBLIC_PATHS = ["/login", "/api/login", "/api/logout"];

/** Everything needs the admin unless it is listed above, including pages added later. */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

  const problem = accessProblem(sessionFromRequest(request));
  if (!problem) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    const { status, code, message } = problem;
    return NextResponse.json(
      { error: { code, message } },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const login = new URL("/login", request.nextUrl);
  if (pathname !== "/" || search) login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

/** Skips build assets and Vercel's analytics scripts, which hold no service data. */
export const config = { matcher: ["/((?!_next/static|_next/image|_vercel/).*)"] };
