import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { demoLogin, safeReturnPath } from "@/lib/auth";
import { currentAdmin } from "@/lib/require-admin";

export const metadata: Metadata = { title: "Sign in" };

type Props = { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> };

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const next = safeReturnPath(params.next);
  if (await currentAdmin()) redirect(next);

  return (
    <section className="panel mx-auto mt-4 max-w-sm p-6 sm:mt-12 sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1 text-sm text-muted">Service health is visible to the admin only.</p>
      <LoginForm next={next} failed={params.error !== undefined} demo={demoLogin()} />
    </section>
  );
}
