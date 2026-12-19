import { formatCompact, formatInteger, formatMs, formatPercent } from "./format";
import type { SeriesPoint } from "./types";

export type MetricKey = keyof SeriesPoint;

interface Metric {
  /** Short name for the chart tabs. */
  tab: string;
  label: string;
  axisLabel: string;
  format: (value: number | null) => string;
  formatTick: (value: number) => string;
}

/** Display settings for the three measures a chart can show. */
export const METRICS: Record<MetricKey, Metric> = {
  errorRate: {
    tab: "Reliability",
    label: "Error rate",
    axisLabel: "Failed requests (%)",
    format: formatPercent,
    formatTick: (v) => `${+(v * 100).toFixed(2)}%`,
  },
  p95Ms: {
    tab: "Latency",
    label: "p95 latency",
    axisLabel: "Milliseconds",
    format: formatMs,
    formatTick: formatInteger,
  },
  requests: {
    tab: "Usage",
    label: "Requests",
    axisLabel: "Requests",
    format: (v) => (v === null ? "No data" : formatInteger(v)),
    formatTick: formatCompact,
  },
};

export const METRIC_KEYS: MetricKey[] = ["errorRate", "p95Ms", "requests"];

export const toMetricKey = (value: string | null): MetricKey =>
  METRIC_KEYS.find((key) => key === value) ?? "errorRate";
