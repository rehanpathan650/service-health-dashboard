import { describe, expect, it } from "vitest";
import rawUsage from "@/data/service-usage.json";
import { normalizeUsage } from "@/lib/usage-data";

const row = (overrides: Record<string, unknown> = {}) => ({
  date: "2026-10-01",
  service: "alpha",
  region: "r1",
  requests: 100,
  errors: 1,
  p95_ms: 50,
  cost_usd: 10,
  ...overrides,
});

describe("normalizeUsage on the real dataset", () => {
  const { records, issues, sourceRows } = normalizeUsage(rawUsage);
  const find = (date: string, service: string) =>
    records.filter((r) => r.date === date && r.service === service);

  it("ends with exactly one record per service per day", () => {
    expect(sourceRows).toBe(241);
    expect(records).toHaveLength(30 * 8);
    expect(new Set(records.map((r) => `${r.date}|${r.service}`)).size).toBe(240);
  });

  it("logs every change it made, and nothing else", () => {
    expect(issues.map((i) => [i.date, i.service, i.code])).toEqual([
      ["2026-10-05", "media-resize", "missing_latency"],
      ["2026-10-09", "search", "unusable_cost"],
      ["2026-10-12", "payments-api", "duplicate_row"],
      ["2026-10-15", "auth-api", "missing_latency"],
      ["2026-10-19", "web-gateway", "service_reattributed"],
    ]);
  });

  it("counts the repeated payments-api row once", () => {
    expect(find("2026-10-12", "payments-api")).toHaveLength(1);
  });

  it("gives the mislabelled Payments-API row to web-gateway, not payments-api", () => {
    expect(find("2026-10-19", "web-gateway")[0]?.requests).toBe(588035);
    expect(find("2026-10-19", "payments-api")[0]?.requests).toBe(95398);
  });

  it("keeps missing latency and negative cost as null instead of inventing a value", () => {
    expect(find("2026-10-05", "media-resize")[0]?.p95Ms).toBeNull();
    expect(find("2026-10-09", "search")[0]).toMatchObject({ costUsd: null, requests: 273809 });
  });

  it("sorts records by date even though the source is out of order", () => {
    const sourceDates = rawUsage.map((r) => r.date);
    expect(sourceDates).not.toEqual([...sourceDates].sort());
    const dates = records.map((r) => r.date);
    expect(dates).toEqual([...dates].sort());
  });
});

describe("normalizeUsage rules", () => {
  it("treats a casing variant as the same service when the day is free", () => {
    const { records, issues } = normalizeUsage([row({ service: " Alpha " })]);
    expect(records[0]?.service).toBe("alpha");
    expect(issues[0]?.code).toBe("service_name_normalized");
  });

  it("rejects a conflicting row when it does not fit the one missing service", () => {
    const { records, issues } = normalizeUsage([
      row(),
      row({ date: "2026-10-02", service: "beta", requests: 500 }),
      row({ service: "Alpha", requests: 999_999 }),
    ]);
    expect(records).toHaveLength(2);
    expect(records[0]?.requests).toBe(100);
    expect(issues[0]).toMatchObject({ code: "conflicting_row", action: "rejected" });
  });

  it("rejects malformed rows without echoing their values", () => {
    const { records, issues } = normalizeUsage([
      row({ date: "2026-02-30" }),
      row({ requests: "<script>" }),
      row({ errors: 101 }),
      null,
      row(),
    ]);
    expect(records).toHaveLength(1);
    expect(issues).toHaveLength(4);
    expect(JSON.stringify(issues)).not.toContain("<script>");
  });

  it("throws when the dataset is not a list", () => {
    expect(() => normalizeUsage({})).toThrow(/array/);
  });
});
