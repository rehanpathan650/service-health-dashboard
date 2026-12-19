import type { Metadata } from "next";
import Link from "next/link";
import { serviceNames } from "@/lib/dataset";
import { currentAdmin } from "@/lib/require-admin";

export const metadata: Metadata = { title: "Not found" };

export default async function NotFound() {
  const names = (await currentAdmin()) ? serviceNames : [];
  return (
    <section className="panel p-6 sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">
        There is no service or page at this address
      </h1>
      {names.length > 0 && (
        <p className="mt-1 text-sm text-muted">These are the services in the dataset:</p>
      )}
      <ul className="mt-4 flex flex-wrap gap-2">
        {names.map((name) => (
          <li key={name}>
            <Link href={`/services/${name}`} className="btn-secondary">
              {name}
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/" className="text-link mt-6 inline-block text-sm">
        Back to dashboard
      </Link>
    </section>
  );
}
