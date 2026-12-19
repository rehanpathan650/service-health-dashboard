"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDate, formatLongDate } from "@/lib/format";
import { METRICS, type MetricKey } from "@/lib/metrics";
import type { HealthStatus, SeriesDay } from "@/lib/types";

const COLOR = {
  single: "#2453c6",
  attention: "#b3261e",
  watch: "#b26a00",
  context: "#aab4c1",
  comparison: "#f4f6f8",
  grid: "#e9ecf0",
  text: "#566274",
};

const DASHES = ["0", "8 3", "2 4"];

interface TrendChartProps {
  series: SeriesDay[];
  metric: MetricKey;
  /** Status per service. Flagged services are colored; the rest stay gray as context. */
  flagged?: Record<string, HealthStatus>;
  /** Fixed line colors per service. Every line then counts as the subject, none as context. */
  colors?: Record<string, string>;
  marker?: { date: string; label: string };
}

export function TrendChart({ series, metric, flagged = {}, colors, marker }: TrendChartProps) {
  const { label, axisLabel, format, formatTick } = METRICS[metric];
  const names = [...new Set(series.flatMap((day) => Object.keys(day.services)))];
  const isSingle = names.length === 1;

  const isFlagged = (name: string) =>
    flagged[name] === "attention" || flagged[name] === "watch";
  // Flagged lines are drawn last so they sit on top of the gray ones.
  const drawOrder = [...names].sort((a, b) => Number(isFlagged(a)) - Number(isFlagged(b)));
  const highlighted = colors ? names : isSingle ? [] : names.filter(isFlagged);

  // Without a flagged line to anchor the eye, a few gray lines need their names beside them.
  const namesAtLineEnd = !isSingle && highlighted.length === 0 && names.length <= 3;

  const colorOf = (name: string) => {
    if (colors) return colors[name] ?? COLOR.context;
    if (isSingle) return COLOR.single;
    const status = flagged[name];
    return status === "attention" || status === "watch" ? COLOR[status] : COLOR.context;
  };

  const hasData = series.some(
    (day) =>
      !day.isComparison && Object.values(day.services).some((point) => point[metric] !== null),
  );
  if (!hasData) {
    return (
      <p className="grid h-64 place-items-center rounded-md border border-dashed border-line-strong px-6 text-center text-sm text-muted sm:h-72">
        No {label} readings for these dates. Try a wider range.
      </p>
    );
  }

  const dashOf = (name: string) =>
    colors ? DASHES[Object.keys(colors).indexOf(name)] : undefined;

  const rangeStart = series.find((day) => !day.isComparison)?.date;
  const comparisonStart = series.find((day) => day.isComparison)?.date;

  return (
    <div>
      <figure
        role="group"
        aria-label={`Line chart of ${label.toLowerCase()} per day for ${names.join(", ")}. The same figures are in the table below.`}
      >
        {(!isSingle || colors) && (
          <figcaption className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {highlighted.map((name) => (
              <LegendItem key={name} color={colorOf(name)} dash={dashOf(name)}>
                {name}
              </LegendItem>
            ))}
            {!colors && (
              <LegendItem color={COLOR.context}>
                {highlighted.length > 0 ? "Other services" : "Each line is one service"}
              </LegendItem>
            )}
          </figcaption>
        )}
        <div className="h-64 sm:h-72">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 288 }}>
            <LineChart data={series} margin={{ top: 18, right: namesAtLineEnd ? 88 : 16, bottom: 4, left: 8 }}>
              <CartesianGrid stroke={COLOR.grid} strokeDasharray="3 4" vertical={false} />
              {comparisonStart && rangeStart && (
                <ReferenceArea
                  x1={comparisonStart}
                  x2={rangeStart}
                  fill={COLOR.comparison}
                  fillOpacity={1}
                  label={{
                    value: "Previous period",
                    position: "insideTopLeft",
                    fill: COLOR.text,
                    fontSize: 12,
                  }}
                />
              )}
              <XAxis
                dataKey="date"
                tickFormatter={formatDate}
                tick={{ fill: COLOR.text, fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: COLOR.context }}
                minTickGap={28}
              />
              <YAxis
                tickFormatter={formatTick}
                tick={{ fill: COLOR.text, fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={64}
                label={{
                  value: axisLabel,
                  angle: -90,
                  position: "insideLeft",
                  style: { textAnchor: "middle", fill: COLOR.text, fontSize: 12 },
                }}
              />
              {marker && (
                <ReferenceLine
                  x={marker.date}
                  stroke={COLOR.attention}
                  strokeDasharray="4 3"
                  label={{
                    value: marker.label,
                    position: "insideTopRight",
                    fill: COLOR.attention,
                    fontSize: 12,
                  }}
                />
              )}
              <Tooltip
                isAnimationActive={false}
                cursor={{ stroke: COLOR.context, strokeWidth: 1 }}
                content={({ active, label: date }) => {
                  const day = active ? series.find((d) => d.date === date) : undefined;
                  if (!day) return null;
                  const rows = Object.entries(day.services)
                    .map(([name, point]) => ({ name, value: point[metric] }))
                    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
                  return (
                    <div className="min-w-48 rounded-md border border-line bg-panel p-3 text-xs shadow-lg">
                      <p className="mb-2 border-b border-line pb-2 font-medium">
                        {formatLongDate(day.date)}
                        {day.isComparison && (
                          <span className="font-normal text-muted"> (previous period)</span>
                        )}
                      </p>
                      {rows.map(({ name, value }) => (
                        <p key={name} className="flex items-center justify-between gap-6 py-0.5">
                          <LegendItem color={colorOf(name)} dash={dashOf(name)}>
                            {name}
                          </LegendItem>
                          <span className="font-medium tabular-nums">{format(value)}</span>
                        </p>
                      ))}
                    </div>
                  );
                }}
              />
              {drawOrder.map((name) => (
                <Line
                  key={name}
                  name={name}
                  dataKey={(day: SeriesDay) => day.services[name]?.[metric] ?? null}
                  stroke={colorOf(name)}
                  strokeWidth={highlighted.includes(name) || isSingle ? 2.5 : 1.5}
                  // A second cue beside color when several lines matter equally.
                  strokeDasharray={dashOf(name)}
                  // A line needs two points, so a one-day range is drawn as dots.
                  dot={series.length === 1 ? { r: 3 } : false}
                  activeDot={{ r: 4, stroke: "#ffffff", strokeWidth: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                  label={
                    namesAtLineEnd
                      ? ({ index, x, y }) =>
                          index === series.length - 1 ? (
                            <text x={Number(x) + 8} y={Number(y) + 4} fill={COLOR.text} fontSize={12}>
                              {name}
                            </text>
                          ) : (
                            <g />
                          )
                      : false
                  }
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </figure>

      <details className="mt-3 text-xs text-muted">
        <summary className="w-fit rounded-sm font-medium hover:text-ink">Show as table</summary>
        <div className="mt-2 max-h-80 overflow-auto">
          <table className="w-full text-right tabular-nums">
            <caption className="sr-only">{label} per day</caption>
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="py-1.5 pr-4 text-left font-medium">
                  Date
                </th>
                {names.map((name) => (
                  <th key={name} scope="col" className="px-2 py-1.5 font-medium whitespace-nowrap">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series.map((day) => (
                <tr key={day.date} className="border-b border-line last:border-0">
                  <th scope="row" className="py-1.5 pr-4 text-left font-normal whitespace-nowrap">
                    {formatDate(day.date)}
                  </th>
                  {names.map((name) => (
                    <td key={name} className="px-2 py-1.5 whitespace-nowrap">
                      {format(day.services[name]?.[metric] ?? null)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

interface LegendItemProps {
  color: string;
  dash?: string;
  children: React.ReactNode;
}

function LegendItem({ color, dash, children }: LegendItemProps) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg aria-hidden="true" width="20" height="4" className="shrink-0">
        <line x1="0" y1="2" x2="20" y2="2" stroke={color} strokeWidth="2" strokeDasharray={dash} />
      </svg>
      {children}
    </span>
  );
}
