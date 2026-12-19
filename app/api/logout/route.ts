import { SESSION_COOKIE } from "@/lib/auth";
import { isCrossSite, redirectTo, sessionCookie } from "@/lib/session-response";

export function POST(request: Request) {
  if (isCrossSite(request)) return new Response("Forbidden", { status: 403 });
  return redirectTo("/login", sessionCookie(request, SESSION_COOKIE, "", 0));
}
