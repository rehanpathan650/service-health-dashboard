/** Mirrors the loaded layout section by section, so nothing jumps when data arrives. */
export function DashboardSkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading service health</span>

      <div className="panel space-y-3 p-5">
        <Bar className="h-5 w-28" />
        <Bar className="h-6 w-56" />
        <Bar className="h-4 w-full max-w-md" />
        <Bar className="h-4 w-full max-w-sm" />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {["errors", "latency", "requests"].map((card) => (
          <div key={card} className="panel space-y-3 p-5">
            <Bar className="h-4 w-24" />
            <Bar className="h-8 w-32" />
            <Bar className="h-4 w-40" />
          </div>
        ))}
      </div>

      <ChartSkeleton />

      <div className="panel p-5">
        <Bar className="h-5 w-32" />
        <div className="mt-5 space-y-5">
          {[1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="flex items-center gap-4">
              <Bar className="size-8" />
              <Bar className="h-4 w-32" />
              <Bar className="ml-auto h-4 w-24 sm:w-64" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="panel p-5">
      <div className="flex justify-between gap-4">
        <Bar className="h-5 w-36" />
        <Bar className="h-8 w-44" />
      </div>
      <Bar className="mt-5 h-64 w-full sm:h-72" />
    </div>
  );
}

function Bar({ className }: { className: string }) {
  return (
    <div className={`max-w-full rounded-md bg-raised motion-safe:animate-pulse ${className}`} />
  );
}
