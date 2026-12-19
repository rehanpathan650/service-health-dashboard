import "server-only";

/** Browsers label where a form post came from. Other sites may not sign people in or out. */
export function isCrossSite(request: Request): boolean {
  return ["cross-site", "same-site"].includes(request.headers.get("sec-fetch-site") ?? "");
}

/** 303 makes the browser load the next page with GET, so a refresh never re-posts the form. */
export function redirectTo(path: string, cookie?: string): Response {
  const headers = new Headers({ Location: path, "Cache-Control": "no-store" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

/** HttpOnly keeps the session away from scripts. Secure is left off only for plain http. */
export function sessionCookie(
  request: Request,
  name: string,
  value: string,
  maxAge: number,
): string {
  const protocol =
    request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const secure = protocol.startsWith("https") ? "; Secure" : "";
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}
