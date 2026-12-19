import "server-only";
import { describeService } from "./insight";
import { ratio } from "./rollup";
import { statusFromScore } from "./health-analysis";
import { buildSummary } from "./summary";
import type {
  DateRange,
  HealthReport,
  HealthStatus,
  ReportService,
  ReportStatus,
  ServiceSummary,
  UsageRecord,
} from "./types";
import type { ReportQuery } from "./usage-query";

const REPORT_STATUS: Record<HealthStatus, ReportStatus> = {
  attention: "critical",
  watch: "watch",
  healthy: "healthy",
  unknown: "insufficient_data",
};

/** null when the requested dates do not overlap the dataset. */
export function buildHealthReport(
  records: UsageRecord[],
  query: ReportQuery,
  datasetRange: DateRange,
): HealthReport | null {
  const { sort, order, ...filters } = query;
  const summary = buildSummary(records, filters, datasetRange);
  if (!summary.range) return null;

  const services = sortServices(summary.services.map(toReportService), sort, order);
  return {
    generatedAt: new Date().toISOString(),
    period: { from: summary.range.from, to: summary.range.to },
    overall: summarizeOverall(services),
    services,
  };
}

function toReportService({ service, current, health }: ServiceSummary): ReportService {
  const successRate = (errorRate: number | null) => (errorRate === null ? null : 1 - errorRate);
  return {
    serviceId: service,
    serviceName: service, // The dataset has no separate display name.
    healthScore: health.healthScore,
    status: REPORT_STATUS[health.status],
    usage: current.requests,
    reliability: percent(successRate(current.errorRate), 4),
    errorRate: percent(current.errorRate, 4),
    latency: current.p95Ms === null ? null : Math.round(current.p95Ms),
    trend: {
      usageChangePercent: changePercent(health.requestsRatio),
      reliabilityChangePercent: changePercent(
        ratio(
          successRate(health.current?.errorRate ?? null),
          successRate(health.previous?.errorRate ?? null),
        ),
      ),
      errorRateChangePercent: changePercent(health.errorRateRatio),
      latencyChangePercent: changePercent(health.p95Ratio),
    },
    factors: health.factors,
    recommendedChecks: describeService(service, health).checkNext,
  };
}

/**
 * The overall score is the lowest service score, not the average. One failing service
 * among eight would barely move an average, and that is exactly what must not be missed.
 */
function summarizeOverall(services: ReportService[]): HealthReport["overall"] {
  const scores = services.flatMap((s) => (s.healthScore === null ? [] : [s.healthScore]));
  if (scores.length === 0) {
    return {
      healthScore: null,
      status: "insufficient_data",
      summary: "There is not enough history before this end date to score any service.",
    };
  }

  const named = (status: ReportStatus) =>
    services.filter((s) => s.status === status).map((s) => s.serviceId);
  const critical = named("critical");
  const watch = named("watch");
  const healthScore = Math.min(...scores);

  return {
    healthScore,
    status: REPORT_STATUS[statusFromScore(healthScore)],
    summary: [
      critical.length > 0 ? `Critical: ${critical.join(", ")}.` : null,
      watch.length > 0 ? `Watch: ${watch.join(", ")}.` : null,
      `${named("healthy").length} of ${services.length} services healthy.`,
    ]
      .filter((part) => part !== null)
      .join(" "),
  };
}

function sortServices(
  services: ReportService[],
  sort: ReportQuery["sort"],
  order: ReportQuery["order"],
): ReportService[] {
  const valueOf = (s: ReportService): number | null => {
    if (sort === "usage") return s.usage;
    if (sort === "latency") return s.latency;
    return s.healthScore === null ? null : 100 - s.healthScore;
  };
  return [...services].sort((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)];
    // Services without a value go last in either direction.
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return order === "asc" ? x - y : y - x;
  });
}

function percent(value: number | null, decimals: number): number | null {
  return value === null ? null : Number((value * 100).toFixed(decimals));
}

const changePercent = (value: number | null) => percent(value === null ? null : value - 1, 1);
