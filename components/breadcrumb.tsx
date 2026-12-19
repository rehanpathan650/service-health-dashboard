"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "./icons";

export function Breadcrumb({ current }: { current: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-1.5 text-sm text-muted">
        <li>
          <Suspense fallback="Back to dashboard">
            <DashboardLink />
          </Suspense>
        </li>
        <li className="flex items-center gap-1.5" aria-current="page">
          <Icon name="chevronRight" className="size-3.5" />
          {current}
        </li>
      </ol>
    </nav>
  );
}

/** Returns to the dashboard with the filters the user arrived with. */
function DashboardLink() {
  const query = useSearchParams().toString();
  return (
    <Link href={query ? `/?${query}` : "/"} className="text-link">
      Back to dashboard
    </Link>
  );
}
