import { z } from "zod";
import { isIsoDate } from "./dates";
import { groupBy } from "./group-by";
import type { DataIssue, UsageRecord } from "./types";

/**
 * Turns the raw export into records the rest of the app can trust, and keeps a
 * list of everything it changed. Every rule here is explained in DATA_NOTES.md.
 */

const count = z.number().int().nonnegative();

const rawRowSchema = z
  .object({
    date: z.string().refine(isIsoDate, "not a calendar date"),
    service: z.string().min(1),
    region: z.string().min(1),
    requests: count,
    errors: count,
    p95_ms: z.number().nonnegative().nullable(),
    cost_usd: z.number().nullable(),
  })
  .refine((row) => row.errors <= row.requests, {
    path: ["errors"],
    message: "more errors than requests",
  });

export interface NormalizedUsage {
  records: UsageRecord[];
  issues: DataIssue[];
  sourceRows: number;
}

const slot = (date: string, service: string) => `${date}|${service}`;

export function normalizeUsage(raw: unknown): NormalizedUsage {
  if (!Array.isArray(raw)) throw new Error("Usage dataset must be an array of rows");

  const issues: DataIssue[] = [];
  const accepted = new Map<string, UsageRecord>();
  /** Rows whose service name cannot be taken at face value; settled in a second pass. */
  const doubtful: UsageRecord[] = [];
  const seenRows = new Set<string>();

  raw.forEach((row: unknown, index) => {
    const parsed = rawRowSchema.safeParse(row);
    if (!parsed.success) {
      const fields = [...new Set(parsed.error.issues.map((i) => i.path.join(".") || "row"))];
      issues.push({
        code: "invalid_row",
        action: "rejected",
        date: null,
        service: null,
        detail: `Source row ${index + 1} failed validation (${fields.join(", ")}).`,
      });
      return;
    }

    const { date, service: sourceName, region, requests, errors, p95_ms, cost_usd } = parsed.data;
    const service = sourceName.trim().toLowerCase();

    const fingerprint = JSON.stringify([date, service, region, requests, errors, p95_ms, cost_usd]);
    if (seenRows.has(fingerprint)) {
      issues.push({
        code: "duplicate_row",
        action: "rejected",
        date,
        service,
        detail: "Exact repeat of another row. Counted once.",
      });
      return;
    }
    seenRows.add(fingerprint);

    const record: UsageRecord = {
      date,
      service,
      region,
      requests,
      errors,
      p95Ms: p95_ms,
      costUsd: cost_usd !== null && cost_usd >= 0 ? cost_usd : null,
    };

    if (sourceName !== service || accepted.has(slot(date, service))) {
      doubtful.push(record);
    } else {
      accepted.set(slot(date, service), record);
    }
  });

  settleDoubtfulRows(doubtful, accepted, issues);

  const records = [...accepted.values()].sort(
    (a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service),
  );

  // Reported last, so each note carries the service name the record ended up with.
  for (const { date, service, p95Ms, costUsd } of records) {
    if (p95Ms === null) {
      issues.push({
        code: "missing_latency",
        action: "set_to_missing",
        date,
        service,
        detail: "No p95 reading. Left blank and excluded from latency averages.",
      });
    }
    if (costUsd === null) {
      issues.push({
        code: "unusable_cost",
        action: "set_to_missing",
        date,
        service,
        detail: "Cost was negative or absent. Left blank and excluded from spend.",
      });
    }
  }

  issues.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  return { records, issues, sourceRows: raw.length };
}

/**
 * A row lands here if its name was oddly written, or if its service already has a
 * different row that day.
 *
 * 1. If the cleaned-up name has no row that day, it was only a spelling variant.
 * 2. Otherwise the label is wrong. Reassign the row only when exactly one service
 *    is missing that day and the row fits that service's region and its observed
 *    range for requests, p95 and cost.
 * 3. If that does not single out one service, reject the row rather than guess.
 */
function settleDoubtfulRows(
  doubtful: UsageRecord[],
  accepted: Map<string, UsageRecord>,
  issues: DataIssue[],
): void {
  const history = groupBy([...accepted.values()], (r) => r.service);

  for (const record of doubtful) {
    const { date, service } = record;

    if (!accepted.has(slot(date, service))) {
      accepted.set(slot(date, service), record);
      issues.push({
        code: "service_name_normalized",
        action: "corrected",
        date,
        service,
        detail: "Service name was written inconsistently. Normalized.",
      });
      continue;
    }

    const missingThatDay = [...history].filter(([name]) => !accepted.has(slot(date, name)));
    const [candidate] = missingThatDay;

    if (candidate && missingThatDay.length === 1 && fitsHistory(record, candidate[1])) {
      const owner = candidate[0];
      accepted.set(slot(date, owner), { ...record, service: owner });
      issues.push({
        code: "service_reattributed",
        action: "corrected",
        date,
        service: owner,
        detail: `Row was labelled ${service}, which already had a row that day. ${owner} was the only service missing, and the row matches its usual requests, latency and cost. Reassigned to ${owner}.`,
      });
    } else {
      issues.push({
        code: "conflicting_row",
        action: "rejected",
        date,
        service,
        detail: "Second, different row for this service and day with no clear owner. Rejected.",
      });
    }
  }
}

function fitsHistory(record: UsageRecord, past: UsageRecord[]): boolean {
  const within = (value: number | null, seen: (number | null)[]) => {
    const known = seen.filter((v) => v !== null);
    return value !== null && value >= Math.min(...known) && value <= Math.max(...known);
  };
  return (
    past.some((p) => p.region === record.region) &&
    within(record.requests, past.map((p) => p.requests)) &&
    within(record.p95Ms, past.map((p) => p.p95Ms)) &&
    within(record.costUsd, past.map((p) => p.costUsd))
  );
}
