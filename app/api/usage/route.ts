import { handleUsageRequest } from "@/lib/api";
import { datasetMeta, usageRecords } from "@/lib/dataset";
import { filterUsage } from "@/lib/usage-query";

/** Normalized daily records. With no dates given, returns the whole dataset range. */
export function GET(request: Request) {
  return handleUsageRequest(request, (query) => {
    const data = filterUsage(usageRecords, query);
    return { data, meta: { count: data.length, ...datasetMeta } };
  });
}
