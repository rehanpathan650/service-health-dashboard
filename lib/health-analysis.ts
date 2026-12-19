import "server-only";
import { formatChange, formatInteger, formatMs, formatPercent } from "./format";
import { HEALTH_RULE } from "./health-rule";
import { ratio } from "./rollup";
import type { HealthStatus, Rollup } from "./types";

/** This week divided by last week for each measure. null when it can't be worked out. */
export interface WeeklyRatios {
  errorRateRatio: number | null;
  p95Ratio: number | null;
  requestsRatio: number | null;
}

type Curve = readonly (readonly [change: number, points: number])[];

/**
 * 100 minus the points lost on errors, latency and traffic. Improvements in errors and
 * latency cost nothing; traffic counts in both directions. A missing measure costs
 * nothing either, because there is no evidence against it.
 */
export function calculateHealthScore(ratios: WeeklyRatios): number {
  const { errorRate, p95, requests } = HEALTH_RULE.deductions;
  const change = (value: number | null) => (value ?? 1) - 1;
  const lost =
    pointsLost(change(ratios.errorRateRatio), errorRate) +
    pointsLost(change(ratios.p95Ratio), p95) +
    pointsLost(Math.abs(change(ratios.requestsRatio)), requests);
  return Math.max(0, Math.round(100 - lost));
}

/** "attention" is the internal name for the critical band. */
export function statusFromScore(score: number): HealthStatus {
  if (score >= HEALTH_RULE.bands.healthy) return "healthy";
  return score >= HEALTH_RULE.bands.watch ? "watch" : "attention";
}

/** Reads a deduction off the curve, interpolating between its points. */
function pointsLost(change: number, curve: Curve): number {
  let [fromChange, fromPoints] = curve[0] ?? [0, 0];
  if (change <= fromChange) return 0;
  for (const [toChange, toPoints] of curve) {
    if (change <= toChange) {
      const progress = (change - fromChange) / (toChange - fromChange);
      return fromPoints + progress * (toPoints - fromPoints);
    }
    [fromChange, fromPoints] = [toChange, toPoints];
  }
  return fromPoints;
}

/**
 * Says in words what moved and what did not, largest change first. The long-run average is
 * context only: it does not change the score.
 */
export function explainFactors(current: Rollup, previous: Rollup, longRun: Rollup): string[] {
  const factors = [
    describeFactor("Error rate", (r) => r.errorRate, formatPercent),
    describeFactor("p95 latency", (r) => r.p95Ms, formatMs),
    describeFactor("Usage", (r) => r.requests, (n) => formatInteger(n ?? 0)),
  ];
  return factors.sort((a, b) => b.change - a.change).flatMap((factor) => factor.lines);

  function describeFactor(
    name: string,
    value: (r: Rollup) => number | null,
    format: (n: number | null) => string,
  ): { change: number; lines: string[] } {
    const weekly = ratio(value(current), value(previous));
    if (weekly === null) return { change: 0, lines: [`${name} has no readings to compare`] };

    const change = Math.abs(weekly - 1);
    if (change <= HEALTH_RULE.ignoredChange) return { change, lines: [`${name} is stable`] };

    const size = weekly >= 2 ? formatChange(weekly) : `${Math.round(change * 100)}%`;
    const detail = `(${format(value(previous))} to ${format(value(current))})`;
    const lines = [
      weekly >= 2
        ? `${name} is ${size} the prior 7 days ${detail}`
        : `${name} ${weekly > 1 ? "rose" : "fell"} ${size} over the prior 7 days ${detail}`,
    ];

    const againstAverage = ratio(value(current), value(longRun));
    const isTotal = name === "Usage"; // A weekly total and a monthly total are not comparable.
    if (!isTotal && againstAverage !== null && againstAverage >= HEALTH_RULE.abnormalDayRatio) {
      lines.push(`${name} is ${againstAverage.toFixed(1)}× its ${longRun.days}-day average`);
    }
    return { change, lines };
  }
}
