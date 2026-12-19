import { z } from "zod";
import { isIsoDate } from "./dates";
import type { UsageRecord } from "./types";

export interface UsageQuery {
  service?: string;
  search?: string;
  from?: string;
  to?: string;
}

const QUERY_KEYS = ["service", "search", "from", "to"] as const;

const isoDate = z.string().refine(isIsoDate, "must be a real date in YYYY-MM-DD format");

export type Parsed<Q> = { ok: true; query: Q } | { ok: false; details: string[] };

/** Validates URL params. Blank values count as "not set"; unknown params are ignored. */
export function parseUsageQuery(params: URLSearchParams, knownServices: string[]): Parsed<UsageQuery> {
  const schema = z
    .object({
      service: z
        .string()
        .toLowerCase()
        .refine((name) => knownServices.includes(name), {
          message: `must be one of ${knownServices.join(", ")}`,
        })
        .optional(),
      search: z.string().max(50, "must be 50 characters or fewer").toLowerCase().optional(),
      from: isoDate.optional(),
      to: isoDate.optional(),
    })
    .refine(({ from, to }) => !from || !to || from <= to, {
      path: ["from"],
      message: "must be on or before to",
    });

  return parseParams(params, QUERY_KEYS, schema);
}

const reportOptions = z.object({
  sort: z.enum(["risk", "usage", "latency"]).default("risk"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type ReportQuery = Omit<UsageQuery, "search"> & z.infer<typeof reportOptions>;

/** The usage filters except search, plus how to order the services. */
export function parseReportQuery(
  params: URLSearchParams,
  knownServices: string[],
): Parsed<ReportQuery> {
  const withoutSearch = new URLSearchParams(params);
  withoutSearch.delete("search");
  const filters = parseUsageQuery(withoutSearch, knownServices);
  const options = parseParams(params, ["sort", "order"], reportOptions);

  if (filters.ok && options.ok) return { ok: true, query: { ...filters.query, ...options.query } };
  return {
    ok: false,
    details: [filters, options].flatMap((part) => (part.ok ? [] : part.details)),
  };
}

/** Reads the named params once each, drops blanks, and checks them against a schema. */
function parseParams<Q>(
  params: URLSearchParams,
  keys: readonly string[],
  schema: z.ZodType<Q>,
): Parsed<Q> {
  const repeated = keys.filter((key) => params.getAll(key).length > 1);
  if (repeated.length > 0) {
    return { ok: false, details: repeated.map((key) => `${key}: must be given only once`) };
  }

  const input = Object.fromEntries(
    keys.flatMap((key) => {
      const value = params.get(key)?.trim();
      return value ? [[key, value]] : [];
    }),
  );
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, query: result.data };
  return {
    ok: false,
    details: result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
  };
}

export function filterUsage(records: UsageRecord[], query: UsageQuery): UsageRecord[] {
  const { service, search, from, to } = query;
  return records.filter(
    (r) =>
      (!service || r.service === service) &&
      (!search || r.service.includes(search)) &&
      (!from || r.date >= from) &&
      (!to || r.date <= to),
  );
}
