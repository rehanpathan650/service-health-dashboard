import { addDays } from "./dates";
import { calculateHealthScore, explainFactors, statusFromScore } from "./health-analysis";
import { HEALTH_RULE } from "./health-rule";
import { ratio, rollup } from "./rollup";
import type { Health, UsageRecord } from "./types";
import { filterUsage } from "./usage-query";

/**
 * Assesses one service for the 7 days up to `asOf`, against the 7 before.
 * @param history every record for the service, sorted by date
 */
export function assessHealth(history: UsageRecord[], asOf: string): Health {
  const { windowDays } = HEALTH_RULE;
  const currentFrom = addDays(asOf, 1 - windowDays);
  const previousFrom = addDays(currentFrom, -windowDays);

  const current = rollup(filterUsage(history, { from: currentFrom, to: asOf }));
  const previous = rollup(
    filterUsage(history, { from: previousFrom, to: addDays(currentFrom, -1) }),
  );

  if (current.days < windowDays || previous.days < windowDays) {
    return {
      status: "unknown",
      healthScore: null,
      factors: ["Needs 14 days of data up to the end date"],
      current: null,
      previous: null,
      errorRateRatio: null,
      p95Ratio: null,
      requestsRatio: null,
      worseningSince: null,
    };
  }

  const ratios = {
    errorRateRatio: ratio(current.errorRate, previous.errorRate),
    p95Ratio: ratio(current.p95Ms, previous.p95Ms),
    requestsRatio: ratio(current.requests, previous.requests),
  };
  const healthScore = calculateHealthScore(ratios);
  const status = statusFromScore(healthScore);

  return {
    status,
    healthScore,
    factors: explainFactors(current, previous, rollup(filterUsage(history, { to: asOf }))),
    current,
    previous,
    ...ratios,
    worseningSince: status === "healthy" ? null : findWorseningStart(history, previousFrom, asOf),
  };
}

/**
 * Walks back from the latest day while each day is still abnormal on error rate or p95.
 * "Normal" is the median day before the two compared weeks.
 */
function findWorseningStart(
  history: UsageRecord[],
  normalBefore: string,
  asOf: string,
): string | null {
  const { abnormalDayRatio } = HEALTH_RULE;
  const errorRateOf = (r: UsageRecord) => ratio(r.errors, r.requests);
  const normalDays = history.filter((r) => r.date < normalBefore);
  const normalP95 = median(normalDays.map((r) => r.p95Ms));
  const normalErrorRate = median(normalDays.map(errorRateOf));

  let start: string | null = null;
  for (const r of history.filter((h) => h.date <= asOf).reverse()) {
    const slow = (ratio(r.p95Ms, normalP95) ?? 0) >= abnormalDayRatio;
    const failing = (ratio(errorRateOf(r), normalErrorRate) ?? 0) >= abnormalDayRatio;
    if (!slow && !failing) break;
    start = r.date;
  }
  return start;
}

function median(values: (number | null)[]): number | null {
  const sorted = values.filter((v) => v !== null).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid];
  if (upper === undefined) return null;
  const lower = sorted.length % 2 === 0 ? (sorted[mid - 1] ?? upper) : upper;
  return (lower + upper) / 2;
}
