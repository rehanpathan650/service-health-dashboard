import { ratio } from "./rollup";
import type { SeriesDay, SeriesPoint } from "./types";

/**
 * One combined point per day across all services, for the metric card sparklines.
 * Weighted by requests, the same way the headline totals are.
 */
export function dailyTotals(series: SeriesDay[]): SeriesPoint[] {
  return series.map((day) => {
    const points = Object.values(day.services);
    const weighted = (key: "errorRate" | "p95Ms") => {
      const known = points.filter((p) => p[key] !== null);
      return ratio(
        known.reduce((sum, p) => sum + (p[key] ?? 0) * p.requests, 0),
        known.reduce((sum, p) => sum + p.requests, 0),
      );
    };
    return {
      requests: points.reduce((sum, p) => sum + p.requests, 0),
      errorRate: weighted("errorRate"),
      p95Ms: weighted("p95Ms"),
    };
  });
}
