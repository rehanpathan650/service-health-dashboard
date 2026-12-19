import { Suspense } from "react";
import { Dashboard } from "@/components/dashboard";
import { DashboardSkeleton } from "@/components/dashboard-skeleton";
import { datasetMeta, serviceNames } from "@/lib/dataset";
import { formatRange } from "@/lib/format";
import { requireAdmin } from "@/lib/require-admin";

export default async function HomePage() {
  await requireAdmin();
  const { datasetRange } = datasetMeta;
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Service Health</h1>
          <p className="mt-1 max-w-prose text-muted">
            A focused view of usage, reliability, and emerging issues across your services.
          </p>
        </div>
        <p className="text-xs text-muted">
          Updated from 30-day dataset, {formatRange(datasetRange)}
        </p>
      </header>

      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard services={serviceNames} datasetRange={datasetRange} />
      </Suspense>
    </>
  );
}
