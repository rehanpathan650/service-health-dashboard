"use client";

import { useSearchParams } from "next/navigation";
import { formatRange } from "@/lib/format";
import type { DatasetMeta, DateRange, Summary } from "@/lib/types";
import { clearFilters, updateUrl } from "@/lib/url-state";
import { CompareView, parseCompared } from "./compare-view";
import { DashboardFilters } from "./dashboard-filters";
import { DashboardSkeleton } from "./dashboard-skeleton";
import { DataQuality } from "./data-quality";
import { EmptyState } from "./empty-state";
import { ExportButton } from "./export-button";
import { InsightCard } from "./insight-card";
import { MetricCards } from "./metric-cards";
import { SegmentedControl } from "./segmented-control";
import { ServiceTable } from "./service-table";
import { TrendSection } from "./trend-section";
import { useApi } from "./use-api";

interface DashboardProps {
  services: string[];
  datasetRange: DateRange;
}

export function Dashboard({ services, datasetRange }: DashboardProps) {
  const params = useSearchParams();
  const isComparing = params.get("view") === "compare";

  // Only real filters reach the API. Comparing picks its own services, so it uses dates only.
  const apiParams = new URLSearchParams(params);
  for (const key of ["metric", "view", "compare"]) apiParams.delete(key);
  if (isComparing) for (const key of ["service", "search"]) apiParams.delete(key);

  const {
    data: summary,
    meta,
    error,
    isLoading,
    retry,
  } = useApi<Summary, DatasetMeta>(`/api/summary?${apiParams}`);
  // Opening Compare starts with the two lowest scores, so it never opens on an empty page.
  const startingPair =
    summary?.services
      .slice(0, 2)
      .map(({ service }) => service)
      .join(",") ?? null;
  const hasResults = Boolean(!error && summary?.range && summary.services.length > 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          label="View"
          options={[
            { value: "overview", label: "Overview" },
            { value: "compare", label: "Compare services" },
          ]}
          value={isComparing ? "compare" : "overview"}
          onChange={(view) =>
            updateUrl(
              view === "compare"
                ? { view, compare: params.get("compare") ?? startingPair }
                : { view: null },
            )
          }
        />
        <div className="flex flex-wrap items-center gap-3">
          <DataQuality meta={meta} />
          {!isComparing && <ExportQuery summary={hasResults ? summary : null} params={apiParams} />}
        </div>
      </div>

      <DashboardFilters
        services={services}
        datasetRange={datasetRange}
        activeRange={summary?.range ?? null}
        params={params}
        datesOnly={isComparing}
        onChange={updateUrl}
        onReset={clearFilters}
      />

      {error ? (
        <EmptyState
          kind="error"
          title="The dashboard could not load"
          action={
            error.details.length > 0 ? RESET_FILTERS : { label: "Try again", onClick: retry }
          }
        >
          <p>{error.message}</p>
          {error.details.map((detail) => (
            <p key={detail} className="mt-1">
              {detail}
            </p>
          ))}
        </EmptyState>
      ) : !summary ? (
        <DashboardSkeleton />
      ) : !summary.range || summary.services.length === 0 ? (
        <EmptyState title="No services match these filters" action={RESET_FILTERS}>
          Try a different name, or dates within {formatRange(datasetRange)}.
        </EmptyState>
      ) : (
        <div
          aria-busy={isLoading}
          className={`transition-opacity ${isLoading ? "opacity-60" : ""}`}
        >
          {isComparing ? (
            <CompareView
              services={services}
              selected={parseCompared(params.get("compare"), services)}
              range={summary.range}
              series={summary.series}
              query={params.toString()}
            />
          ) : (
            <Overview summary={summary} range={summary.range} query={params.toString()} />
          )}
        </div>
      )}
    </div>
  );
}

const RESET_FILTERS = { label: "Reset filters", onClick: clearFilters };

function Overview(props: { summary: Summary; range: DateRange; query: string }) {
  const { summary, range, query } = props;
  const { services, series } = summary;
  return (
    <div className="space-y-5">
      <InsightCard summary={summary} query={query} />
      <MetricCards summary={summary} />
      <TrendSection
        series={series}
        context={`${
          services.length === 1 ? services[0]?.service : `${services.length} services`
        }, ${formatRange(range)}`}
        flagged={Object.fromEntries(services.map(({ service, health }) => [service, health.status]))}
      />
      <ServiceTable services={services} series={series} query={query} />
    </div>
  );
}

/**
 * Exports exactly the dates on screen. With no dates in the URL the dashboard shows the
 * latest 7 days, while /api/export would return all 30, so the range is always sent.
 */
function ExportQuery({ summary, params }: { summary: Summary | null; params: URLSearchParams }) {
  const query = new URLSearchParams(params);
  if (summary?.range) {
    query.set("from", summary.range.from);
    query.set("to", summary.range.to);
  }
  const value = summary ? query.toString() : null;
  return <ExportButton key={value} query={value} />;
}
