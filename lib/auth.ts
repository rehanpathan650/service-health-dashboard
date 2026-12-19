import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const SESSION_COOKIE = "session";
export const SESSION_SECONDS = 8 * 60 * 60;

/** Public on purpose: the sign-in page shows these so anyone reviewing the demo can get in. */
const DEMO = { username: "admin", password: "health-demo-2026" };

const sessionSchema = z.object({
  username: z.string(),
  role: z.string(),
  /** Unix time in seconds. */
  expiresAt: z.number(),
});

export type Session = z.infer<typeof sessionSchema>;

/** The one account. Setting ADMIN_PASSWORD replaces the demo login. */
function adminAccount() {
  const { ADMIN_USERNAME, ADMIN_PASSWORD } = process.env;
  return ADMIN_PASSWORD
    ? { username: ADMIN_USERNAME || DEMO.username, password: ADMIN_PASSWORD, isDemo: false }
    : { ...DEMO, isDemo: true };
}

/** The login to show on the sign-in page. null once a private password is set. */
export function demoLogin(): { username: string; password: string } | null {
  return adminAccount().isDemo ? DEMO : null;
}

/**
 * The key includes the login, so changing the password signs everyone out. The demo needs no
 * secret, because its password is public anyway. A private password does need one.
 */
function signingKey(): Buffer {
  const { username, password, isDemo } = adminAccount();
  const secret = process.env.AUTH_SECRET ?? "";
  if (!isDemo && secret.length < 32) {
    throw new Error("Set AUTH_SECRET to at least 32 random characters when using ADMIN_PASSWORD");
  }
  return sha256(JSON.stringify([secret, username, password]));
}

const sha256 = (text: string) => createHash("sha256").update(text).digest();
const sign = (payload: string) => createHmac("sha256", signingKey()).update(payload).digest();

export function checkLogin(username: string, password: string): boolean {
  const admin = adminAccount();
  // Hashing gives equal lengths, so the comparison time says nothing about the password.
  const nameMatches = timingSafeEqual(sha256(username), sha256(admin.username));
  const passwordMatches = timingSafeEqual(sha256(password), sha256(admin.password));
  return nameMatches && passwordMatches;
}

/** A session token: readable by the browser if it tries, but not changeable. */
export function createSessionToken(
  username: string,
  role = "admin",
  expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS,
): string {
  const session: Session = { username, role, expiresAt };
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload).toString("base64url")}`;
}

/** null when the token is missing, altered or expired. */
export function readSessionToken(token: string | undefined): Session | null {
  const [payload, signature, ...rest] = token?.split(".") ?? [];
  if (!payload || !signature || rest.length > 0) return null;

  const expected = sign(payload);
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  const session = sessionSchema.parse(JSON.parse(Buffer.from(payload, "base64url").toString()));
  return session.expiresAt > Date.now() / 1000 ? session : null;
}

export function sessionFromRequest(request: Request): Session | null {
  const prefix = `${SESSION_COOKIE}=`;
  const cookies = request.headers.get("cookie")?.split("; ") ?? [];
  return readSessionToken(cookies.find((c) => c.startsWith(prefix))?.slice(prefix.length));
}

export const isAdmin = (session: Session | null): session is Session => session?.role === "admin";

/** Why a request may not read data, or null when it may. */
export function accessProblem(session: Session | null) {
  if (!session) return { status: 401, code: "signed_out", message: "Sign in to continue." };
  if (!isAdmin(session)) {
    return { status: 403, code: "forbidden", message: "Only the admin can see this data." };
  }
  return null;
}

/** Keeps "return to" links on this site. Anything else goes to the dashboard. */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  const base = "http://localhost";
  if (!URL.canParse(value, base)) return "/";
  const url = new URL(value, base);
  // Checked after parsing, because "/.//evil.com" only becomes "//evil.com" at that point.
  if (url.origin !== base || url.pathname.startsWith("//")) return "/";
  return url.pathname + url.search;
}
