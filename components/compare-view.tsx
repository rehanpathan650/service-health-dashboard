"use client";

import Link from "next/link";
import { formatChange, formatInteger, formatMs, formatRange } from "@/lib/format";
import type {
  DateRange,
  HealthReport,
  HealthReportMeta,
  HealthStatus,
  ReportService,
  ReportStatus,
  SeriesDay,
} from "@/lib/types";
import { updateUrl } from "@/lib/url-state";
import { ChartSkeleton } from "./dashboard-skeleton";
import { EmptyState } from "./empty-state";
import { HealthBadge } from "./health-badge";
import { TrendSection } from "./trend-section";
import { useApi } from "./use-api";

const MAX_COMPARED = 3;

/** Checked to stay distinct for color-blind readers. Lines also differ by dash pattern. */
const COLORS = ["#2453c6", "#8e2a7e", "#12a594"];

const BADGE: Record<ReportStatus, HealthStatus> = {
  critical: "attention",
  watch: "watch",
  healthy: "healthy",
  insufficient_data: "unknown",
};

/** Reads ?compare=a,b,c, ignoring unknown names, repeats and anything past the limit. */
export function parseCompared(value: string | null, services: string[]): string[] {
  const names = new Set((value ?? "").split(","));
  return [...names].filter((name) => services.includes(name)).slice(0, MAX_COMPARED);
}

interface CompareViewProps {
  services: string[];
  selected: string[];
  range: DateRange;
  /** Daily figures for every service, from /api/summary. */
  series: SeriesDay[];
  /** Current view state, carried to the detail page so "back" restores it. */
  query: string;
}

export function CompareView({ services, selected, range, series, query }: CompareViewProps) {
  return (
    <div className="space-y-5">
      <ServicePicker services={services} selected={selected} />
      {selected.length === 0 ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted">
          Choose a service above to see its health, then add up to two more to compare.
        </p>
      ) : (
        <Comparison selected={selected} range={range} series={series} query={query} />
      )}
    </div>
  );
}

function ServicePicker({ services, selected }: { services: string[]; selected: string[] }) {
  const isFull = selected.length >= MAX_COMPARED;
  const toggle = (name: string) => {
    const next = selected.includes(name)
      ? selected.filter((other) => other !== name)
      : [...selected, name];
    updateUrl({ compare: next.join(",") });
  };

  return (
    <fieldset className="panel p-5 sm:p-6" aria-describedby="compare-limit">
      <legend className="sr-only">Services to compare</legend>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-semibold tracking-tight">Compare services</h2>
        <p id="compare-limit" role="status" className="text-sm text-muted">
          {isFull
            ? `${MAX_COMPARED} of ${MAX_COMPARED} chosen. Remove one to add another: more lines would be hard to tell apart.`
            : `${selected.length} of ${MAX_COMPARED} chosen`}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {services.map((name) => {
          const slot = selected.indexOf(name);
          return (
            <label
              key={name}
              className={`btn-secondary relative has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                slot >= 0
                  ? "cursor-pointer border-accent bg-accent-soft hover:bg-accent-soft"
                  : isFull
                    ? "cursor-not-allowed border-line font-normal text-muted/70 hover:bg-panel"
                    : "cursor-pointer font-normal"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={slot >= 0}
                disabled={isFull && slot < 0}
                onChange={() => toggle(name)}
              />
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full border border-line-strong"
                style={slot >= 0 ? { backgroundColor: COLORS[slot], borderColor: COLORS[slot] } : {}}
              />
              {name}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Comparison({ selected, range, series, query }: Omit<CompareViewProps, "services">) {
  const report = useApi<HealthReport, HealthReportMeta>(
    `/api/health-report?${new URLSearchParams({ from: range.from, to: range.to })}`,
  );

  if (report.error) {
    return (
      <EmptyState
        kind="error"
        title="The comparison could not load"
        action={{ label: "Try again", onClick: report.retry }}
      >
        {report.error.message}
      </EmptyState>
    );
  }
  if (!report.data) return <ChartSkeleton />;

  const chosen = selected.flatMap(
    (name) => report.data?.services.find((s) => s.serviceId === name) ?? [],
  );
  const chosenSeries = series.map((day) => ({
    ...day,
    services: Object.fromEntries(
      selected.flatMap((name) => {
        const point = day.services[name];
        return point ? [[name, point]] : [];
      }),
    ),
  }));

  return (
    <div
      aria-busy={report.isLoading}
      className={`space-y-5 transition-opacity ${report.isLoading ? "opacity-60" : ""}`}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {chosen.map((service, index) => (
          <ServiceCard
            key={service.serviceId}
            service={service}
            color={COLORS[index] ?? ""}
            query={query}
          />
        ))}
      </div>
      <p className="text-xs text-muted">
        Totals cover {formatRange(range)}. Scores and changes always use the 7 days up to the end
        date against the 7 before.
      </p>
      <TrendSection
        series={chosenSeries}
        context={`${selected.join(", ")}, ${formatRange(range)}`}
        colors={Object.fromEntries(selected.map((name, index) => [name, COLORS[index] ?? ""]))}
      />
    </div>
  );
}

interface ServiceCardProps {
  service: ReportService;
  color: string;
  query: string;
}

function ServiceCard({ service, color, query }: ServiceCardProps) {
  const { serviceId, serviceName, healthScore, status, trend, factors } = service;
  const rows = [
    {
      label: "Error rate",
      value: service.errorRate === null ? "No data" : `${service.errorRate.toFixed(2)}%`,
      change: trend.errorRateChangePercent,
    },
    { label: "p95 latency", value: formatMs(service.latency), change: trend.latencyChangePercent },
    { label: "Requests", value: formatInteger(service.usage), change: trend.usageChangePercent },
  ];

  return (
    <section aria-label={serviceName} className="panel flex flex-col p-5">
      <h3 className="flex items-center gap-2 font-semibold">
        <span
          aria-hidden="true"
          className="size-2.5 rounded-full"
          style={{ backgroundColor: color }}
        />
        {serviceName}
      </h3>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p>
          <span className="text-3xl font-semibold tracking-tight tabular-nums">
            {healthScore ?? "–"}
          </span>
          <span className="text-sm text-muted">{healthScore === null ? " no score" : " / 100"}</span>
        </p>
        <HealthBadge status={BADGE[status]} />
      </div>

      <table className="mt-4 w-full border-t border-line text-sm">
        <thead className="sr-only">
          <tr>
            <th scope="col">Measure</th>
            <th scope="col">Value</th>
            <th scope="col">7-day change</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line tabular-nums">
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="py-2.5 text-left font-normal text-muted">
                {row.label}
              </th>
              <td className="py-2.5 text-right">
                <span className="font-medium whitespace-nowrap">{row.value}</span>
                <span className="block text-xs whitespace-nowrap text-muted">
                  {row.change === null ? "no trend yet" : `${formatChange(1 + row.change / 100)} in 7 days`}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h4 className="mt-4 text-xs font-medium text-muted">Why this score</h4>
      <ul className="mt-1.5 grow space-y-1 text-sm">
        {factors.map((factor) => (
          <li key={factor}>{factor}</li>
        ))}
      </ul>
      <Link
        href={`/services/${serviceId}${query ? `?${query}` : ""}`}
        className="text-link mt-4 w-fit text-sm"
      >
        View {serviceName}
      </Link>
    </section>
  );
}
