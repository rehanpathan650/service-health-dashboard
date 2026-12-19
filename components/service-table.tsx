"use client";

import Link from "next/link";
import { useState } from "react";
import { formatChange, formatCompact, formatMs, formatPercent, formatUsd } from "@/lib/format";
import type { HealthStatus, SeriesDay, ServiceSummary } from "@/lib/types";
import { HealthBadge } from "./health-badge";
import { Icon } from "./icons";
import { Sparkline } from "./sparkline";

interface ServiceTableProps {
  /** Already ordered worst first; that is the default order. */
  services: ServiceSummary[];
  series: SeriesDay[];
  /** Current view state, carried to the detail page so "back" restores it. */
  query: string;
}

type SortKey = "errorRate" | "p95Ms" | "requests" | "costUsd";
type Sort = { key: SortKey; direction: "descending" | "ascending" } | null;

const LINE_COLOR: Record<HealthStatus, string> = {
  attention: "text-attention",
  watch: "text-watch",
  healthy: "text-muted",
  unknown: "text-muted",
};

/** Highest first, then lowest first, then back to worst health first. */
function nextSort(sort: Sort, key: SortKey): Sort {
  if (sort?.key !== key) return { key, direction: "descending" };
  return sort.direction === "descending" ? { key, direction: "ascending" } : null;
}

export function ServiceTable({ services, series, query }: ServiceTableProps) {
  const [sort, setSort] = useState<Sort>(null);
  const rows = sort
    ? [...services].sort(
        (a, b) =>
          ((a.current[sort.key] ?? 0) - (b.current[sort.key] ?? 0)) *
          (sort.direction === "ascending" ? 1 : -1),
      )
    : services;

  const flaggedCount = services.filter((s) =>
    ["attention", "watch"].includes(s.health.status),
  ).length;
  const splitAt = Math.max(0, series.findIndex((day) => !day.isComparison));
  const header = (key: SortKey, label: string, className = "") => (
    <SortHeader
      label={label}
      className={className}
      direction={sort?.key === key ? sort.direction : null}
      onSort={() => setSort(nextSort(sort, key))}
    />
  );

  return (
    <section aria-labelledby="services-heading" className="panel overflow-hidden">
      <div className="px-4 pt-5 pb-4 sm:px-6">
        <h2 id="services-heading" className="font-semibold tracking-tight">
          Service health
        </h2>
        <p className="mt-0.5 text-sm text-muted">
          {flaggedCount} of {services.length} flagged.{" "}
          {sort ? "Sorted by the selected column." : "Lowest health score first."}
        </p>
      </div>
      <table className="w-full text-sm">
        <thead className="border-y border-line bg-raised/60 text-xs text-muted">
          <tr>
            <th scope="col" className="py-2 pr-2 pl-4 text-left font-medium sm:pl-6">
              Service
            </th>
            <th scope="col" className="hidden px-3 py-2 text-left font-medium md:table-cell">
              Status and score
            </th>
            {header("errorRate", "Error rate")}
            {header("p95Ms", "p95", "max-[359px]:hidden")}
            {header("requests", "Requests", "hidden sm:table-cell")}
            {header("costUsd", "Spend", "hidden lg:table-cell")}
            <th scope="col" className="hidden px-3 py-2 text-left font-medium lg:table-cell">
              Error rate trend
            </th>
            <th scope="col" className="w-8 pr-4 sm:pr-6">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line tabular-nums">
          {rows.map(({ service, region, current, health }) => (
            // The service link stretches over the row, so the whole row is one real link.
            <tr
              key={service}
              className="group relative transition-colors focus-within:bg-raised/60 hover:bg-raised/60"
            >
              <th scope="row" className="py-3 pr-2 pl-4 text-left font-medium sm:pl-6">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="hidden size-8 shrink-0 place-items-center rounded-md border border-line bg-raised text-xs font-semibold text-muted uppercase sm:grid"
                  >
                    {service.slice(0, 2)}
                  </span>
                  <div>
                    <Link
                      href={`/services/${service}${query ? `?${query}` : ""}`}
                      className="whitespace-nowrap after:absolute after:inset-0"
                    >
                      {service}
                    </Link>
                    <span className="hidden text-xs font-normal text-muted sm:block">{region}</span>
                    <span className="mt-1 block md:hidden">
                      <HealthBadge status={health.status} score={health.healthScore} />
                    </span>
                  </div>
                </div>
              </th>
              <td className="hidden px-3 py-3 md:table-cell">
                <HealthBadge status={health.status} score={health.healthScore} />
              </td>
              <td className="px-2 py-3 text-right sm:px-3">{formatPercent(current.errorRate)}</td>
              <td className="px-2 py-3 text-right whitespace-nowrap max-[359px]:hidden sm:px-3">
                {formatMs(current.p95Ms)}
              </td>
              <td className="hidden px-3 py-3 text-right sm:table-cell">
                {formatCompact(current.requests)}
              </td>
              <td className="hidden px-3 py-3 text-right lg:table-cell">
                {formatUsd(current.costUsd)}
                {current.daysMissingCost > 0 && (
                  <span className="block text-xs text-muted">1 day missing</span>
                )}
              </td>
              <td className="hidden px-3 py-3 lg:table-cell">
                <div className="flex items-center gap-3">
                  <Sparkline
                    values={series.map((day) => day.services[service]?.errorRate ?? null)}
                    splitAt={splitAt}
                    className={LINE_COLOR[health.status]}
                  />
                  <span className="hidden text-xs whitespace-nowrap text-muted xl:inline">
                    {health.errorRateRatio === null
                      ? "Too little history"
                      : `${formatChange(health.errorRateRatio)} vs prior week`}
                  </span>
                </div>
              </td>
              <td className="pr-4 text-muted transition-colors group-hover:text-accent sm:pr-6">
                <Icon name="chevronRight" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

interface SortHeaderProps {
  label: string;
  className: string;
  direction: "ascending" | "descending" | null;
  onSort: () => void;
}

function SortHeader({ label, className, direction, onSort }: SortHeaderProps) {
  const icon =
    direction === null ? "sort" : direction === "descending" ? "arrowDown" : "arrowUp";
  return (
    <th scope="col" aria-sort={direction ?? "none"} className={`p-0 text-right ${className}`}>
      <button
        type="button"
        onClick={onSort}
        className={`inline-flex items-center gap-1 rounded-sm px-2 py-2 font-medium whitespace-nowrap hover:text-ink active:text-accent sm:px-3 ${direction ? "text-ink" : ""}`}
      >
        <Icon name={icon} className="size-3" />
        {label}
      </button>
    </th>
  );
}
