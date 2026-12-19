import {
  formatChange,
  formatCompact,
  formatInteger,
  formatMs,
  formatPercent,
  formatRange,
  formatUnitCost,
  formatUsd,
} from "@/lib/format";
import { ratio } from "@/lib/rollup";
import { dailyTotals } from "@/lib/series";
import type { ServiceSummary, Summary } from "@/lib/types";
import { Icon } from "./icons";
import { Sparkline } from "./sparkline";

export function MetricCards({ summary }: { summary: Summary }) {
  const { totals, comparison, services, series } = summary;
  const { current, previous } = totals;
  const isSingle = services.length === 1;
  const daily = dailyTotals(series);
  const splitAt = Math.max(0, series.findIndex((day) => !day.isComparison));

  const highest = (value: (s: ServiceSummary) => number) =>
    services.reduce<ServiceSummary | null>(
      (top, s) => (top === null || value(s) > value(top) ? s : top),
      null,
    );
  const mostErrors = highest((s) => s.current.errors);
  const slowest = highest((s) => s.current.p95Ms ?? 0);
  const errorShare = ratio(mostErrors?.current.errors ?? null, current.errors);

  return (
    <div>
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard
          label="Error rate"
          value={formatPercent(current.errorRate)}
          change={ratio(current.errorRate, previous?.errorRate ?? null)}
          higherIsWorse
          trend={daily.map((d) => d.errorRate)}
          splitAt={splitAt}
        >
          {formatInteger(current.errors)} failed requests
          {!isSingle && mostErrors && errorShare !== null && (
            <>
              , {Math.round(errorShare * 100)}% from{" "}
              <span className="font-medium text-ink">{mostErrors.service}</span>
            </>
          )}
        </MetricCard>

        <MetricCard
          label={isSingle ? "p95 latency" : "p95 latency, weighted by traffic"}
          value={formatMs(current.p95Ms)}
          change={ratio(current.p95Ms, previous?.p95Ms ?? null)}
          higherIsWorse
          trend={daily.map((d) => d.p95Ms)}
          splitAt={splitAt}
        >
          {isSingle || !slowest ? (
            "Average of daily p95 readings"
          ) : (
            <>
              Slowest is <span className="font-medium text-ink">{slowest.service}</span> at{" "}
              {formatMs(slowest.current.p95Ms)}
            </>
          )}
          {excluded(current.daysMissingLatency)}
        </MetricCard>

        <MetricCard
          label="Requests"
          value={formatCompact(current.requests)}
          change={ratio(current.requests, previous?.requests ?? null)}
          trend={daily.map((d) => d.requests)}
          splitAt={splitAt}
        >
          {formatUsd(current.costUsd)} spend, {formatUnitCost(current.costPer1k)} per 1,000
          {excluded(current.daysMissingCost)}
        </MetricCard>
      </div>

      <p className="mt-2.5 text-xs text-muted">
        {comparison
          ? `Change is against ${formatRange(comparison)}, shown in gray.`
          : "No change shown: the period before this range is not in the dataset."}
        {comparison &&
          !comparison.weekdayAligned &&
          " The two periods hold different weekdays, so weekend dips can skew request totals. Use 7 or 14 days for a fair comparison."}
      </p>
    </div>
  );
}

const excluded = (days: number) =>
  days > 0 ? `. Excludes ${days} missing ${days === 1 ? "reading" : "readings"}` : "";

interface MetricCardProps {
  label: string;
  value: string;
  /** Current divided by previous period. null when there is nothing to compare. */
  change: number | null;
  higherIsWorse?: boolean;
  trend: (number | null)[];
  splitAt: number;
  children: React.ReactNode;
}

function MetricCard(props: MetricCardProps) {
  const { label, value, change, higherIsWorse = false, trend, splitAt, children } = props;
  return (
    <section aria-label={label} className="panel p-5">
      <h3 className="text-sm text-muted">{label}</h3>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div>
          <p className="text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
          {change !== null && <ChangeLabel ratio={change} higherIsWorse={higherIsWorse} />}
        </div>
        {/* The narrowest phones and three-column tablets have no room for it. */}
        <div className="max-[359px]:hidden md:max-lg:hidden">
          <Sparkline values={trend} splitAt={splitAt} width={104} height={40} />
        </div>
      </div>
      <p className="mt-3 border-t border-line pt-3 text-sm text-muted">{children}</p>
    </section>
  );
}

function ChangeLabel({ ratio: change, higherIsWorse }: { ratio: number; higherIsWorse: boolean }) {
  const text = formatChange(change);
  const isFlat = text === "no change";
  // Colored only past the same 25% bar the status rule uses, so small wobbles stay neutral.
  const tone =
    higherIsWorse && change >= 1.25
      ? "text-attention"
      : higherIsWorse && change <= 0.8
        ? "text-healthy"
        : "text-muted";
  return (
    <p className={`mt-1 flex items-center gap-1 text-sm font-medium whitespace-nowrap ${tone}`}>
      {!isFlat && <Icon name={change > 1 ? "arrowUp" : "arrowDown"} className="size-3.5" />}
      {isFlat ? "No change" : text}
      <span className="font-normal text-muted">vs prior period</span>
    </p>
  );
}
