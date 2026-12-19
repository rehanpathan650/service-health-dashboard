/** Shared shapes. Types only, so client components can import them safely. */

export interface UsageRecord {
  date: string; // YYYY-MM-DD
  service: string;
  region: string;
  requests: number;
  errors: number;
  /** null when the source had no reading. Never replaced with a guess. */
  p95Ms: number | null;
  /** null when the source value was unusable. */
  costUsd: number | null;
}

export type DataIssueCode =
  | "invalid_row"
  | "duplicate_row"
  | "conflicting_row"
  | "service_name_normalized"
  | "service_reattributed"
  | "missing_latency"
  | "unusable_cost";

export interface DataIssue {
  code: DataIssueCode;
  action: "rejected" | "corrected" | "set_to_missing";
  date: string | null;
  service: string | null;
  detail: string;
}

export interface DateRange {
  from: string;
  to: string;
}

export interface Rollup {
  days: number;
  requests: number;
  errors: number;
  /** errors / requests, 0..1. null when there were no requests. */
  errorRate: number | null;
  /** Request-weighted mean of daily p95 readings. An approximation, not a true p95. */
  p95Ms: number | null;
  costUsd: number;
  /** Cost per 1,000 requests, using only days that have a cost. */
  costPer1k: number | null;
  daysMissingLatency: number;
  daysMissingCost: number;
}

export type HealthStatus = "attention" | "watch" | "healthy" | "unknown";

export interface Health {
  status: HealthStatus;
  /** The latest 7 days and the 7 before them. null when history is too short. */
  current: Rollup | null;
  previous: Rollup | null;
  errorRateRatio: number | null;
  p95Ratio: number | null;
  requestsRatio: number | null;
  /** 0 to 100, higher is better. null when history is too short. Sets the status. */
  healthScore: number | null;
  /** What moved and what did not, in words, largest change first. */
  factors: string[];
  /** First day of the unbroken run of abnormal days, if one is in progress. */
  worseningSince: string | null;
}

export interface Insight {
  service: string;
  status: HealthStatus;
  headline: string;
  whatChanged: string;
  whyItMatters: string;
  checkNext: string[];
}

export interface ServiceSummary {
  service: string;
  region: string;
  current: Rollup;
  previous: Rollup | null;
  health: Health;
}

export interface SeriesPoint {
  requests: number;
  errorRate: number | null;
  p95Ms: number | null;
}

export interface SeriesDay {
  date: string;
  /** True when the day belongs to the comparison period, not the selected range. */
  isComparison: boolean;
  services: Record<string, SeriesPoint>;
}

export interface Summary {
  /** null when the requested dates do not overlap the dataset. */
  range: (DateRange & { days: number }) | null;
  comparison: (DateRange & { weekdayAligned: boolean }) | null;
  totals: { current: Rollup; previous: Rollup | null };
  services: ServiceSummary[];
  series: SeriesDay[];
  attention: Insight | null;
}

/** Statuses as /api/health-report names them. */
export type ReportStatus = "healthy" | "watch" | "critical" | "insufficient_data";

export interface ReportService {
  serviceId: string;
  serviceName: string;
  healthScore: number | null;
  status: ReportStatus;
  /** Requests in the period. */
  usage: number;
  /** Percent of requests that succeeded in the period. */
  reliability: number | null;
  /** Percent of requests that failed in the period. */
  errorRate: number | null;
  /** Request-weighted average of daily p95 readings, in milliseconds. */
  latency: number | null;
  /** The 7 days up to the end date against the 7 before. null when history is too short. */
  trend: {
    usageChangePercent: number | null;
    reliabilityChangePercent: number | null;
    errorRateChangePercent: number | null;
    latencyChangePercent: number | null;
  };
  factors: string[];
  recommendedChecks: string[];
}

export interface HealthReport {
  generatedAt: string;
  period: DateRange;
  overall: { healthScore: number | null; status: ReportStatus; summary: string };
  services: ReportService[];
}

export interface HealthReportMeta {
  recordCount: number;
  dataQualityNotes: string[];
}

export interface DatasetMeta {
  datasetRange: DateRange;
  sourceRows: number;
  normalizedRecords: number;
  issues: DataIssue[];
}

export interface ApiError {
  error: { code: string; message: string; details?: string[] };
}
