import Link from "next/link";
import { addDays } from "@/lib/dates";
import {
  formatChange,
  formatDate,
  formatInteger,
  formatMs,
  formatPercent,
  formatRange,
} from "@/lib/format";
import { HEALTH_RULE } from "@/lib/health-rule";
import type { Health, Summary } from "@/lib/types";
import { HealthBadge } from "./health-badge";
import { Icon } from "./icons";

interface InsightCardProps {
  summary: Summary;
  /** Current view state, carried to the detail page so "back" restores it. */
  query: string;
}

/** The answer to "what needs me this morning?". Every figure comes from the summary. */
export function InsightCard({ summary, query }: InsightCardProps) {
  const { attention: insight, services, range } = summary;
  if (!range) return null;

  const flagged = services.find((s) => s.service === insight?.service);
  if (!insight || !flagged) {
    const isUnknown = services.some((s) => s.health.status === "unknown");
    return (
      <section aria-label="Needs attention" className="panel p-5">
        <HealthBadge status={isUnknown ? "unknown" : "healthy"} />
        <h2 className="mt-3 text-lg font-semibold tracking-tight">
          {isUnknown
            ? "Health can't be judged for these dates"
            : services.length === 1
              ? `${services[0]?.service} is steady`
              : "No service in this view needs attention"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {isUnknown
            ? "Status needs 14 days of data up to the end date. Choose a later end date to see it."
            : "Error rate, latency and traffic are all within their usual weekly range."}
        </p>
        <RuleNote asOf={range.to} />
      </section>
    );
  }

  const isUrgent = insight.status === "attention";
  const since = flagged.health.worseningSince;

  return (
    <section
      aria-label="Needs attention"
      className={`panel overflow-hidden ${isUrgent ? "border-attention/35" : "border-watch/35"}`}
    >
      <div className="grid lg:grid-cols-[1fr_22rem]">
        <div className="p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <HealthBadge status={insight.status} />
            <span className="text-sm text-muted">
              Health score{" "}
              <span className="font-medium text-ink tabular-nums">
                {flagged.health.healthScore}/100
              </span>
            </span>
          </div>
          <h2 className="mt-3 text-xl font-semibold tracking-tight">
            {isUrgent ? "Investigate" : "Keep watching"}: {insight.service}
          </h2>
          <p className="mt-1.5 max-w-prose">
            {insight.headline}
            {since && `, every day since ${formatDate(since)}`}.
          </p>
          <p className="mt-1.5 max-w-prose text-sm text-muted">{insight.whyItMatters}</p>

          <p className="mt-4 max-w-prose text-sm">
            <span className="font-medium">Suggested check: </span>
            <span className="text-muted">{insight.checkNext[0]}</span>
          </p>
          <Link
            href={`/services/${insight.service}${query ? `?${query}` : ""}`}
            className="mt-4 inline-flex h-9 items-center gap-1 rounded-md bg-accent pr-2.5 pl-3.5 text-sm font-medium text-white transition-colors hover:bg-accent-strong active:bg-ink"
          >
            View {insight.service}
            <Icon name="chevronRight" />
          </Link>
        </div>
        <Drivers health={flagged.health} isUrgent={isUrgent} />
      </div>
      <div className="border-t border-line px-5 pb-4 sm:px-6">
        <RuleNote asOf={range.to} />
      </div>
    </section>
  );
}

/** Before and after for each measure, with the ones that tripped the rule emphasized. */
function Drivers({ health, isUrgent }: { health: Health; isUrgent: boolean }) {
  const { current, previous, errorRateRatio, p95Ratio, requestsRatio } = health;
  if (!current || !previous) return null;
  const { ignoredChange } = HEALTH_RULE;

  const rows = [
    {
      label: "Error rate",
      before: formatPercent(previous.errorRate),
      after: formatPercent(current.errorRate),
      ratio: errorRateRatio,
      isDriver: (errorRateRatio ?? 1) - 1 > ignoredChange,
    },
    {
      label: "p95 latency",
      before: formatMs(previous.p95Ms),
      after: formatMs(current.p95Ms),
      ratio: p95Ratio,
      isDriver: (p95Ratio ?? 1) - 1 > ignoredChange,
    },
    {
      label: "Requests",
      before: formatInteger(previous.requests),
      after: formatInteger(current.requests),
      ratio: requestsRatio,
      isDriver:
        Math.abs((requestsRatio ?? 1) - 1) > ignoredChange,
    },
  ];
  const tone = isUrgent ? "text-attention" : "text-watch";

  return (
    <div
      className={`border-t border-line px-5 py-4 sm:px-6 lg:border-t-0 lg:border-l lg:py-6 ${isUrgent ? "bg-attention-soft/45" : "bg-watch-soft/45"}`}
    >
      <h3 className="text-xs font-medium text-muted">Last 7 days vs the 7 before</h3>
      <dl className="mt-2 divide-y divide-line">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-sm">
              {row.label}
              <span className="block text-xs text-muted tabular-nums">
                {row.before} → {row.after}
              </span>
            </dt>
            <dd
              className={`tabular-nums ${row.isDriver ? `text-xl font-semibold ${tone}` : "text-sm text-muted"}`}
            >
              {row.ratio === null ? "No data" : formatChange(row.ratio)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function RuleNote({ asOf }: { asOf: string }) {
  const { bands, windowDays } = HEALTH_RULE;
  const week = formatRange({ from: addDays(asOf, 1 - windowDays), to: asOf });
  return (
    <details className="mt-4 text-xs text-muted">
      <summary className="w-fit rounded-sm font-medium hover:text-ink">
        How the health score works
      </summary>
      <p className="mt-2 max-w-prose leading-relaxed">
        Each service starts at 100 and loses points for changes against its own previous week (
        {week} against the 7 days before), whatever start date you pick. A higher error rate costs
        up to 50 points, higher p95 latency up to 45, and a traffic change up to 25. Changes within
        10% cost nothing. Healthy is {bands.healthy} or more, watch is {bands.watch} to{" "}
        {bands.healthy - 1}, critical is below {bands.watch}. The lowest score is shown here.
      </p>
    </details>
  );
}
