import type { UsageRecord } from "./types";

const COLUMNS: { header: string; value: (r: UsageRecord) => string | number | null }[] = [
  { header: "date", value: (r) => r.date },
  { header: "service", value: (r) => r.service },
  { header: "region", value: (r) => r.region },
  { header: "requests", value: (r) => r.requests },
  { header: "errors", value: (r) => r.errors },
  { header: "p95_ms", value: (r) => r.p95Ms },
  { header: "cost_usd", value: (r) => r.costUsd },
];

/** Cleaned records as CSV. Missing readings stay blank rather than becoming zero. */
export function toCsv(records: UsageRecord[]): string {
  const rows = [
    COLUMNS.map((column) => column.header),
    ...records.map((record) => COLUMNS.map((column) => column.value(record))),
  ];
  return rows.map((row) => `${row.map(escapeCsvCell).join(",")}\r\n`).join("");
}

/**
 * Spreadsheets run cells that start with = + - or @ as formulas, and some strip a leading
 * tab or carriage return first. A leading apostrophe makes them plain text.
 */
export function escapeCsvCell(value: string | number | null): string {
  if (value === null) return "";
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
