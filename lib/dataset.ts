import "server-only";
import rawUsage from "@/data/service-usage.json";
import type { DatasetMeta } from "./types";
import { normalizeUsage } from "./usage-data";

/** The dataset ships with the app, so it is cleaned once per server process. */
const { records, issues, sourceRows } = normalizeUsage(rawUsage);

const first = records[0];
const last = records[records.length - 1];
if (!first || !last) throw new Error("Usage dataset has no valid rows");

export const usageRecords = records;

export const serviceNames: string[] = [...new Set(records.map((r) => r.service))].sort();

export const datasetMeta: DatasetMeta = {
  datasetRange: { from: first.date, to: last.date },
  sourceRows,
  normalizedRecords: records.length,
  issues,
};
