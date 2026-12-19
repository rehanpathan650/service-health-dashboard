import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getExport } from "@/app/api/export/route";
import { GET as getReport } from "@/app/api/health-report/route";
import { POST as login } from "@/app/api/login/route";
import { POST as logout } from "@/app/api/logout/route";
import { GET as getSummary } from "@/app/api/summary/route";
import { GET as getUsage } from "@/app/api/usage/route";
import { createSessionToken, demoLogin, readSessionToken, safeReturnPath } from "@/lib/auth";
import { proxy } from "@/proxy";

const withCookie = (path: string, token?: string) =>
  new NextRequest(`http://localhost${path}`, {
    headers: token ? { cookie: `theme=dark; session=${token}` } : {},
  });

const post = (fields: Record<string, string>, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/login", {
    method: "POST",
    body: new URLSearchParams(fields),
    headers,
  });

const demo = demoLogin() ?? { username: "", password: "" };

afterEach(() => vi.unstubAllEnvs());

describe("signing in", () => {
  it("sets a protected cookie and opens the page first asked for", async () => {
    const response = await login(post({ ...demo, next: "/services/search?metric=p95Ms" }));
    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/services/search?metric=p95Ms");
    const cookie = response.headers.get("Set-Cookie") ?? "";
    expect(cookie).toContain("HttpOnly; SameSite=Lax");
    const token = cookie.slice("session=".length, cookie.indexOf(";"));
    expect(readSessionToken(token)).toMatchObject({ username: "admin", role: "admin" });
  });

  it("marks the cookie Secure on https", async () => {
    const response = await login(post(demo, { "x-forwarded-proto": "https" }));
    expect(response.headers.get("Set-Cookie")).toContain("; Secure");
  });

  it.each([
    { username: "admin", password: "wrong" },
    { username: "root", password: demo.password },
    { username: "admin" },
    {},
  ])("refuses %j without a cookie", async (fields) => {
    const response = await login(post(fields as Record<string, string>));
    expect(response.headers.get("Location")).toContain("/login?error=1");
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it("refuses posts from other sites", async () => {
    const response = await login(post(demo, { "sec-fetch-site": "cross-site" }));
    expect(response.status).toBe(403);
  });

  it("clears the cookie on sign out", () => {
    expect(logout(post({})).headers.get("Set-Cookie")).toContain("session=; Path=/; Max-Age=0");
  });
});

describe("sessions", () => {
  it("rejects altered, expired and malformed tokens", () => {
    const token = createSessionToken("admin", "viewer");
    const [, signature] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ username: "admin", role: "admin", expiresAt: 9e9 }),
    ).toString("base64url");
    expect(readSessionToken(token)).not.toBeNull();
    expect(readSessionToken(`${forged}.${signature}`)).toBeNull();
    expect(readSessionToken(createSessionToken("admin", "admin", 1))).toBeNull();
    for (const bad of [undefined, "", ".", "a.b", "a.b.c"]) {
      expect(readSessionToken(bad)).toBeNull();
    }
  });

  it("hides the demo login and drops old sessions once a private password is set", () => {
    const old = createSessionToken("admin");
    vi.stubEnv("ADMIN_PASSWORD", "a-private-password");
    vi.stubEnv("AUTH_SECRET", "x".repeat(32));
    expect(demoLogin()).toBeNull();
    expect(readSessionToken(old)).toBeNull();
  });

  it("will not run a private password without a proper secret", () => {
    vi.stubEnv("ADMIN_PASSWORD", "a-private-password");
    vi.stubEnv("AUTH_SECRET", "short");
    expect(() => createSessionToken("admin")).toThrow("AUTH_SECRET");
  });
});

describe("access", () => {
  const endpoints = { getUsage, getSummary, getReport, getExport };

  it.each(Object.entries(endpoints))("%s itself checks the session", async (_, get) => {
    expect(get(withCookie("/")).status).toBe(401);
    expect(get(withCookie("/", createSessionToken("sam", "viewer"))).status).toBe(403);
    const allowed = get(withCookie("/", createSessionToken("admin")));
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("sends signed-out visitors to sign in and remembers the page", () => {
    const response = proxy(withCookie("/services/search?metric=p95Ms"));
    expect(response.status).toBe(307);
    const target = new URL(response.headers.get("Location") ?? "");
    expect(target.pathname).toBe("/login");
    expect(target.searchParams.get("next")).toBe("/services/search?metric=p95Ms");
  });

  it("answers signed-out API calls with 401, and lets the admin through", () => {
    expect(proxy(withCookie("/api/usage")).status).toBe(401);
    expect(proxy(withCookie("/api/usage", createSessionToken("admin"))).status).toBe(200);
    expect(proxy(withCookie("/login")).status).toBe(200);
  });
});

it.each([
  ["/services/search?x=1", "/services/search?x=1"],
  ["https://evil.com", "/"],
  ["//evil.com", "/"],
  ["/\\evil.com", "/"],
  ["/.//evil.com", "/"],
  ["/\t/evil.com", "/"],
  ["javascript:alert(1)", "/"],
  [undefined, "/"],
])("returns to %j as %j", (value, expected) => {
  expect(safeReturnPath(value)).toBe(expected);
});
