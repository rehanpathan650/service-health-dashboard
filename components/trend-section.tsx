"use client";

import { useSearchParams } from "next/navigation";
import { METRIC_KEYS, METRICS, toMetricKey } from "@/lib/metrics";
import type { HealthStatus, SeriesDay } from "@/lib/types";
import { updateUrl } from "@/lib/url-state";
import { SegmentedControl } from "./segmented-control";
import { TrendChart } from "./trend-chart";

interface TrendSectionProps {
  series: SeriesDay[];
  /** What the chart covers, e.g. "8 services, 24 Oct – 30 Oct". */
  context: string;
  flagged?: Record<string, HealthStatus>;
  /** Fixed line colors, for comparing a few chosen services. */
  colors?: Record<string, string>;
  marker?: { date: string; label: string };
}

export function TrendSection({ series, context, flagged, colors, marker }: TrendSectionProps) {
  const metric = toMetricKey(useSearchParams().get("metric"));
  return (
    <section aria-labelledby="trend-heading" className="panel p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="trend-heading" className="font-semibold tracking-tight">
            {METRICS[metric].label} per day
          </h2>
          <p className="mt-0.5 text-sm text-muted">{context}</p>
        </div>
        <SegmentedControl
          label="Chart measure"
          className="w-full sm:w-auto"
          options={METRIC_KEYS.map((key) => ({ value: key, label: METRICS[key].tab }))}
          value={metric}
          onChange={(key) => updateUrl({ metric: key })}
        />
      </div>
      <TrendChart
        series={series}
        metric={metric}
        flagged={flagged}
        colors={colors}
        // The marker dates a rise in errors or latency, so it says nothing about traffic.
        marker={metric === "requests" ? undefined : marker}
      />
    </section>
  );
}
