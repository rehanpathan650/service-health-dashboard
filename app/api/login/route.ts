import {
  checkLogin,
  createSessionToken,
  safeReturnPath,
  SESSION_COOKIE,
  SESSION_SECONDS,
} from "@/lib/auth";
import { isCrossSite, redirectTo, sessionCookie } from "@/lib/session-response";

/** A plain form post, so signing in works before any JavaScript has loaded. */
export async function POST(request: Request) {
  if (isCrossSite(request)) return new Response("Forbidden", { status: 403 });

  const form = await request.formData().catch(() => new FormData());
  const username = form.get("username");
  const password = form.get("password");
  const next = safeReturnPath(form.get("next"));

  const valid =
    typeof username === "string" &&
    typeof password === "string" &&
    checkLogin(username.trim(), password);
  if (!valid) return redirectTo(`/login?${new URLSearchParams({ error: "1", next })}`);

  const token = createSessionToken(username.trim());
  return redirectTo(next, sessionCookie(request, SESSION_COOKIE, token, SESSION_SECONDS));
}
