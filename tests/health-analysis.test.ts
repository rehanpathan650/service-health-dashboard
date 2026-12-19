import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { datasetMeta, usageRecords } from "@/lib/dataset";
import { assessHealth } from "@/lib/health";
import { calculateHealthScore, statusFromScore } from "@/lib/health-analysis";
import { buildHealthReport } from "@/lib/health-report";
import type { UsageRecord } from "@/lib/types";
import type { ReportQuery } from "@/lib/usage-query";

const score = (errorRateRatio: number | null, p95Ratio: number | null, requestsRatio = 1) =>
  calculateHealthScore({ errorRateRatio, p95Ratio, requestsRatio });

/** Builds `days` of steady data, then lets the test change the final 7 days. */
const history = (days: number, lastWeek: Partial<UsageRecord> = {}): UsageRecord[] =>
  Array.from({ length: days }, (_, i) => ({
    date: addDays("2026-01-01", i),
    service: "alpha",
    region: "r1",
    requests: 1000,
    errors: 10,
    p95Ms: 100,
    costUsd: 1,
    ...(i >= days - 7 ? lastWeek : {}),
  }));

describe("health score", () => {
  it("is 100 when nothing moved, or only improved", () => {
    expect(score(1, 1)).toBe(100);
    expect(score(0.2, 0.5)).toBe(100);
    expect(score(1.1, 1.1, 0.9)).toBe(100); // within ordinary weekly noise
  });

  it("maps scores to bands at 80 and 60", () => {
    expect([100, 80, 79, 60, 59, 0].map(statusFromScore)).toEqual([
      "healthy",
      "healthy",
      "watch",
      "watch",
      "attention",
      "attention",
    ]);
  });

  it("lets one bad measure set the status, except traffic", () => {
    expect(statusFromScore(score(1.25, 1))).toBe("watch");
    expect(statusFromScore(score(2, 1))).toBe("attention");
    expect(statusFromScore(score(1, 1.25))).toBe("watch");
    expect(statusFromScore(score(1, 1.5))).toBe("attention");
    expect(statusFromScore(score(1, 1, 50))).toBe("watch");
    expect(statusFromScore(score(1, 1, 0))).toBe("watch");
  });

  it("adds up small problems and never goes below 0", () => {
    expect(statusFromScore(score(1.2, 1.2))).toBe("watch");
    expect(score(100, 100, 0)).toBe(0);
  });

  it("never rises as a measure gets worse", () => {
    const scores = [1, 1.1, 1.2, 1.3, 1.6, 2, 2.5, 3, 9].map((r) => score(r, 1));
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it("does not punish a missing measure", () => {
    expect(score(null, null)).toBe(100);
  });
});

describe("assessHealth", () => {
  it("marks a service critical when errors and latency climb, and says why", () => {
    const records = history(28, { errors: 40, p95Ms: 200 });
    const health = assessHealth(records, "2026-01-28");
    expect(health).toMatchObject({ status: "attention", worseningSince: "2026-01-22" });
    expect(health.healthScore).toBeLessThan(60);
    expect(health.factors).toEqual([
      "Error rate is 4.0× the prior 7 days (1.00% to 4.00%)",
      "Error rate is 2.3× its 28-day average",
      "p95 latency is 2.0× the prior 7 days (100 ms to 200 ms)",
      "p95 latency is 1.6× its 28-day average",
      "Usage is stable",
    ]);
  });

  it("gives no score, rather than a good one, with under 14 days", () => {
    expect(assessHealth(history(13), "2026-01-13")).toMatchObject({
      status: "unknown",
      healthScore: null,
    });
  });
});

describe("buildHealthReport on the real dataset", () => {
  const report = (query: Partial<ReportQuery> = {}) =>
    buildHealthReport(
      usageRecords,
      { sort: "risk", order: "desc", ...query },
      datasetMeta.datasetRange,
    );

  it("takes the overall score from the worst service, so it can't be averaged away", () => {
    const result = report();
    const scores = result?.services.map((s) => s.healthScore ?? 100) ?? [];
    expect(result?.overall.healthScore).toBe(Math.min(...scores));
    expect(result?.overall.status).toBe("critical");
    expect(result?.overall.summary).toBe("Critical: search. 7 of 8 services healthy.");
  });

  it("sorts by the chosen measure and direction", () => {
    expect(report()?.services[0]?.serviceId).toBe("search");
    const usage = report({ sort: "usage", order: "asc" })?.services.map((s) => s.usage) ?? [];
    expect(usage).toHaveLength(8);
    expect(usage).toEqual([...usage].sort((a, b) => a - b));
  });

  it("reports insufficient data early in the month", () => {
    expect(report({ to: "2026-10-07" })?.overall).toMatchObject({
      healthScore: null,
      status: "insufficient_data",
    });
  });
});
