import { describe, expect, it, vi } from "vitest";
import { GET as getExport } from "@/app/api/export/route";
import { GET as getReport } from "@/app/api/health-report/route";
import { GET as getUsage } from "@/app/api/usage/route";
import { handleUsageRequest } from "@/lib/api";
import { createSessionToken } from "@/lib/auth";
import { escapeCsvCell, toCsv } from "@/lib/csv";
import type { ApiError, HealthReport, HealthReportMeta, UsageRecord } from "@/lib/types";

const request = (path: string) =>
  new Request(`http://localhost${path}`, {
    headers: { cookie: `session=${createSessionToken("admin")}` },
  });

describe("GET /api/health-report", () => {
  it("returns the documented shape and is never cached", async () => {
    const response = getReport(request("/api/health-report?service=search"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");

    const body = (await response.json()) as { data: HealthReport; meta: HealthReportMeta };
    expect(body.data.period).toEqual({ from: "2026-10-24", to: "2026-10-30" });
    expect(body.data.services).toHaveLength(1);
    expect(body.data.services[0]).toMatchObject({ serviceId: "search", status: "critical" });
    expect(body.meta.recordCount).toBe(7);
    expect(body.meta.dataQualityNotes).toHaveLength(1);
  });

  it.each([
    ["from=2026-02-30", "from"],
    ["from=2026-10-20&to=2026-10-01", "from"],
    ["from=2027-01-01", "dataset covers"],
    ["sort=name", "sort"],
    ["order=up", "order"],
    ["sort=risk&sort=usage", "sort"],
    ["service=nope", "service"],
  ])("rejects %s with a reason", async (query, reason) => {
    const response = getReport(request(`/api/health-report?${query}`));
    expect(response.status).toBe(400);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const { error } = (await response.json()) as ApiError;
    expect(error.details?.join()).toContain(reason);
  });
});

describe("GET /api/export", () => {
  it("downloads the same rows /api/usage returns for the same filters", async () => {
    const query = "search=api&from=2026-10-05&to=2026-10-06";
    const response = getExport(request(`/api/export?${query}`));
    expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="service-health-report.csv"',
    );
    const usage = (await getUsage(request(`/api/usage?${query}`)).json()) as {
      data: UsageRecord[];
    };
    expect(await response.text()).toBe(toCsv(usage.data));
    expect(usage.data).toHaveLength(4);
  });

  it("rejects bad filters with JSON, not a broken file", () => {
    const response = getExport(request("/api/export?from=nope"));
    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toContain("application/json");
  });
});

describe("CSV cells", () => {
  it.each([
    ["=1+1", "'=1+1"],
    ["+1", "'+1"],
    ["-1", "'-1"],
    ["@SUM(A1)", "'@SUM(A1)"],
    ["\t=1", "'\t=1"],
    ['=HYPERLINK("x","y")', `"'=HYPERLINK(""x"",""y"")"`],
  ])("makes %j plain text", (input, output) => {
    expect(escapeCsvCell(input)).toBe(output);
  });

  it("quotes commas, quotes and line breaks, and leaves blanks blank", () => {
    expect(escapeCsvCell("a,b")).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell("a\nb")).toBe('"a\nb"');
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(0)).toBe("0");
  });
});

it("hides internal details when the server fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = handleUsageRequest(request("/api/usage"), () => {
    throw new Error("secret path");
  });
  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain("secret path");
  expect(log).toHaveBeenCalled();
  log.mockRestore();
});
