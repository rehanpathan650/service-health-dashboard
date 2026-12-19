const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const shortDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const longDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const NO_DATA = "No data";
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

export const formatInteger = (n: number) => integer.format(n);
export const formatCompact = (n: number) => compact.format(n);
export const formatUsd = (n: number) => usdWhole.format(n);
export const formatUnitCost = (n: number | null) => (n === null ? NO_DATA : usd.format(n));
export const formatPercent = (n: number | null) =>
  n === null ? NO_DATA : `${(n * 100).toFixed(2)}%`;
export const formatMs = (n: number | null) => (n === null ? NO_DATA : `${integer.format(n)} ms`);
export const formatDate = (iso: string) => shortDate.format(toDate(iso));
export const formatLongDate = (iso: string) => longDate.format(toDate(iso));
/** "1 Oct – 30 Oct 2026", with the first year too when the range crosses New Year. */
export function formatRange({ from, to }: { from: string; to: string }): string {
  const withYear = (iso: string) => `${formatDate(iso)} ${iso.slice(0, 4)}`;
  if (from === to) return withYear(to);
  const start = from.slice(0, 4) === to.slice(0, 4) ? formatDate(from) : withYear(from);
  return `${start} – ${withYear(to)}`;
}

/** A ratio as people say it: "3.2×" for large rises, "+4%" for everything else. */
export function formatChange(ratio: number): string {
  if (ratio >= 2) return `${ratio.toFixed(1)}×`;
  const percent = Math.round((ratio - 1) * 100);
  if (percent === 0) return "no change";
  return `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`;
}
