import type { Rollup, UsageRecord } from "./types";

/** The only place request, error, latency and cost totals are calculated. */
export function rollup(records: UsageRecord[]): Rollup {
  const sum = (rows: UsageRecord[], value: (r: UsageRecord) => number) =>
    rows.reduce((total, r) => total + value(r), 0);

  const withLatency = records.filter((r) => r.p95Ms !== null);
  const withCost = records.filter((r) => r.costUsd !== null);

  const requests = sum(records, (r) => r.requests);
  const errors = sum(records, (r) => r.errors);
  const costUsd = sum(withCost, (r) => r.costUsd ?? 0);

  return {
    days: new Set(records.map((r) => r.date)).size,
    requests,
    errors,
    errorRate: ratio(errors, requests),
    p95Ms: ratio(
      sum(withLatency, (r) => (r.p95Ms ?? 0) * r.requests),
      sum(withLatency, (r) => r.requests),
    ),
    costUsd: Math.round(costUsd * 100) / 100,
    costPer1k: ratio(costUsd * 1000, sum(withCost, (r) => r.requests)),
    daysMissingLatency: records.length - withLatency.length,
    daysMissingCost: records.length - withCost.length,
  };
}

/** a / b, or null when either is missing or b is zero. Never NaN or Infinity. */
export function ratio(a: number | null, b: number | null): number | null {
  return a === null || b === null || b === 0 ? null : a / b;
}
