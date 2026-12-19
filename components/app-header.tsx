import Link from "next/link";
import { datasetMeta } from "@/lib/dataset";
import { formatDate } from "@/lib/format";
import { currentAdmin } from "@/lib/require-admin";

export async function AppHeader() {
  const admin = await currentAdmin();
  const { to } = datasetMeta.datasetRange;
  return (
    <header className="border-b border-line bg-panel">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 rounded-sm font-semibold tracking-tight">
          <ProductMark />
          <span className="text-sm">Service Health Dashboard</span>
        </Link>
        <span className="hidden rounded border border-line bg-raised px-1.5 py-0.5 text-xs font-medium text-muted sm:inline">
          Operations view
        </span>
        {admin && (
          <div className="ml-auto flex items-center gap-4 text-xs text-muted">
            <p className="max-md:hidden">
              Data to{" "}
              <time dateTime={to} className="font-medium whitespace-nowrap text-ink">
                {formatDate(to)} {to.slice(0, 4)}
              </time>
            </p>
            <p className="max-sm:hidden">
              Signed in as <span className="font-medium text-ink">{admin.username}</span>
            </p>
            <form method="post" action="/api/logout">
              <button type="submit" className="btn-secondary">
                Sign out
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}

function ProductMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0">
      <rect width="24" height="24" rx="6" className="fill-accent" />
      <path
        d="M5 13h3.2l2-5.5 3.6 9 2-3.5H19"
        fill="none"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
