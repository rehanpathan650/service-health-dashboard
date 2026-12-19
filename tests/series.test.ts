import { expect, it } from "vitest";
import { dailyTotals } from "@/lib/series";

it("combines services per day, weighted by requests, skipping missing latency", () => {
  const [day] = dailyTotals([
    {
      date: "2026-10-01",
      isComparison: false,
      services: {
        a: { requests: 100, errorRate: 0.1, p95Ms: 100 },
        b: { requests: 300, errorRate: 0, p95Ms: 200 },
        c: { requests: 600, errorRate: 0, p95Ms: null },
      },
    },
  ]);
  expect(day?.requests).toBe(1000);
  expect(day?.errorRate).toBeCloseTo(0.01);
  expect(day?.p95Ms).toBeCloseTo(175);
});
