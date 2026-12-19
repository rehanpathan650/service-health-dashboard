import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isAdmin, readSessionToken, SESSION_COOKIE, type Session } from "./auth";

/** The signed-in admin, or null. For server components. */
export async function currentAdmin(): Promise<Session | null> {
  const session = readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  return isAdmin(session) ? session : null;
}

/**
 * Call first in every page that shows data. proxy.ts already turns signed-out visitors away,
 * but a page should not depend on that being configured correctly.
 */
export async function requireAdmin(): Promise<Session> {
  return (await currentAdmin()) ?? redirect("/login");
}
