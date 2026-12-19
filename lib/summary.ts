import { addDays, daysInRange } from "./dates";
import { groupBy } from "./group-by";
import { assessHealth } from "./health";
import { compareBySeverity, describeService } from "./insight";
import { ratio, rollup } from "./rollup";
import type { DateRange, SeriesDay, Summary, UsageRecord } from "./types";
import { filterUsage, type UsageQuery } from "./usage-query";

const DEFAULT_RANGE_DAYS = 7;

/**
 * Builds everything the dashboard shows. With no dates given it covers the latest
 * seven days in the dataset (not today's date: the dataset is a fixed export).
 */
export function buildSummary(
  records: UsageRecord[],
  query: UsageQuery,
  datasetRange: DateRange,
): Summary {
  const range = resolveRange(query, datasetRange);
  if (!range) {
    return {
      range: null,
      comparison: null,
      totals: { current: rollup([]), previous: null },
      services: [],
      series: [],
      attention: null,
    };
  }

  const days = daysInRange(range.from, range.to);
  const earlier = { from: addDays(range.from, -days), to: addDays(range.from, -1) };
  const comparison = earlier.from >= datasetRange.from ? earlier : null;

  // Status looks at history from before the selected range, so filter by name first.
  const matching = filterUsage(records, { service: query.service, search: query.search });
  const current = filterUsage(matching, range);
  const previous = comparison && filterUsage(matching, comparison);

  const services = [...groupBy(current, (r) => r.service)]
    .map(([service, rows]) => ({
      service,
      region: rows[0]?.region ?? "",
      current: rollup(rows),
      previous: previous && rollup(filterUsage(previous, { service })),
      health: assessHealth(filterUsage(matching, { service }), range.to),
    }))
    .sort(compareBySeverity);

  const worst = services.find(({ health }) => ["attention", "watch"].includes(health.status));

  return {
    range: { ...range, days },
    comparison: comparison && { ...comparison, weekdayAligned: days % 7 === 0 },
    totals: { current: rollup(current), previous: previous && rollup(previous) },
    services,
    series: buildSeries([...(previous ?? []), ...current], range.from),
    attention: worst ? describeService(worst.service, worst.health) : null,
  };
}

/** Fills in missing dates and clamps to the dataset. null when nothing overlaps. */
function resolveRange(query: UsageQuery, dataset: DateRange): DateRange | null {
  const to = query.to && query.to < dataset.to ? query.to : dataset.to;
  const wanted = query.from ?? addDays(to, 1 - DEFAULT_RANGE_DAYS);
  const from = wanted > dataset.from ? wanted : dataset.from;
  return from <= to ? { from, to } : null;
}

function buildSeries(records: UsageRecord[], rangeStart: string): SeriesDay[] {
  return [...groupBy(records, (r) => r.date)].map(([date, rows]) => ({
    date,
    isComparison: date < rangeStart,
    services: Object.fromEntries(
      rows.map((r) => [
        r.service,
        { requests: r.requests, errorRate: ratio(r.errors, r.requests), p95Ms: r.p95Ms },
      ]),
    ),
  }));
}
