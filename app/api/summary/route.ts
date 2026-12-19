import { handleUsageRequest } from "@/lib/api";
import { datasetMeta, usageRecords } from "@/lib/dataset";
import { buildSummary } from "@/lib/summary";

/** Totals, per-service rollups and the attention insight. Defaults to the latest 7 days. */
export function GET(request: Request) {
  return handleUsageRequest(request, (query) => ({
    data: buildSummary(usageRecords, query, datasetMeta.datasetRange),
    meta: datasetMeta,
  }));
}
