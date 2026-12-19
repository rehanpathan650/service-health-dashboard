import { describe, expect, it } from "vitest";
import { datasetMeta, serviceNames, usageRecords } from "@/lib/dataset";
import { rollup } from "@/lib/rollup";
import { buildSummary } from "@/lib/summary";
import type { UsageRecord } from "@/lib/types";
import { filterUsage, parseUsageQuery, type UsageQuery } from "@/lib/usage-query";

const summarize = (query: UsageQuery = {}) =>
  buildSummary(usageRecords, query, datasetMeta.datasetRange);

const record = (overrides: Partial<UsageRecord>): UsageRecord => ({
  date: "2026-10-01",
  service: "alpha",
  region: "r1",
  requests: 100,
  errors: 0,
  p95Ms: 100,
  costUsd: 1,
  ...overrides,
});

describe("rollup", () => {
  it("weights by requests and leaves missing latency and cost out of the averages", () => {
    const result = rollup([
      record({ requests: 100, errors: 10, p95Ms: 100, costUsd: 1 }),
      record({ requests: 300, p95Ms: 200, costUsd: 3, date: "2026-10-02" }),
      record({ requests: 600, p95Ms: null, costUsd: null, date: "2026-10-03" }),
    ]);
    expect(result.errorRate).toBeCloseTo(0.01); // 10 / 1000, not the mean of daily rates
    expect(result.p95Ms).toBeCloseTo(175); // (100*100 + 200*300) / 400
    expect(result.costPer1k).toBeCloseTo(10); // $4 / 400 requests
    expect(result).toMatchObject({ daysMissingLatency: 1, daysMissingCost: 1 });
  });

  it("returns null rates, not NaN, for no records", () => {
    expect(rollup([])).toMatchObject({ requests: 0, errorRate: null, p95Ms: null });
  });
});

describe("buildSummary", () => {
  it("defaults to the latest 7 days against the 7 before", () => {
    const { range, comparison } = summarize();
    expect(range).toEqual({ from: "2026-10-24", to: "2026-10-30", days: 7 });
    expect(comparison).toEqual({ from: "2026-10-17", to: "2026-10-23", weekdayAligned: true });
  });

  it("flags search, and only search, as needing attention", () => {
    const { attention, services } = summarize();
    expect(attention?.service).toBe("search");
    expect(services[0]?.health.worseningSince).toBe("2026-10-21");
    expect(services.slice(1).map((s) => s.health.status)).toEqual(Array(7).fill("healthy"));
  });

  it("would have raised search early, with no false alarms before that", () => {
    const flaggedOn = (to: string) =>
      summarize({ to })
        .services.filter((s) => s.health.status !== "healthy")
        .map((s) => `${s.service}:${s.health.status}`);
    for (let day = 14; day <= 21; day += 1) expect(flaggedOn(`2026-10-${day}`)).toEqual([]);
    expect(flaggedOn("2026-10-22")).toEqual(["search:watch"]);
    expect(flaggedOn("2026-10-24")).toEqual(["search:attention"]);
  });

  it("offers no comparison when the earlier period falls outside the data", () => {
    const summary = summarize({ from: "2026-10-01", to: "2026-10-30" });
    expect(summary.comparison).toBeNull();
    expect(summary.totals.previous).toBeNull();
  });

  it("says unknown instead of healthy when history is too short", () => {
    expect(summarize({ to: "2026-10-10" }).services[0]?.health.status).toBe("unknown");
  });

  it("returns an empty summary for dates outside the dataset", () => {
    expect(summarize({ from: "2027-01-01" })).toMatchObject({ range: null, services: [] });
    expect(summarize({ to: "2025-01-01" })).toMatchObject({ range: null, services: [] });
  });
});

describe("query handling", () => {
  const parse = (qs: string) => parseUsageQuery(new URLSearchParams(qs), serviceNames);

  it("combines search and inclusive date filters", () => {
    const rows = filterUsage(usageRecords, { search: "api", from: "2026-10-05", to: "2026-10-06" });
    expect(rows.map((r) => `${r.date} ${r.service}`)).toEqual([
      "2026-10-05 auth-api",
      "2026-10-05 payments-api",
      "2026-10-06 auth-api",
      "2026-10-06 payments-api",
    ]);
  });

  it("treats blank params as not set", () => {
    expect(parse("service=&from=&search=%20")).toEqual({ ok: true, query: {} });
  });

  it.each([
    "service=nope",
    "from=2026-02-30",
    "from=yesterday",
    "from=2026-10-09&to=2026-10-01",
    "service=search&service=ledger",
    `search=${"x".repeat(51)}`,
  ])("rejects %s", (qs) => {
    expect(parse(qs).ok).toBe(false);
  });
});
