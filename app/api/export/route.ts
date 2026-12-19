import { handleUsageRequest } from "@/lib/api";
import { toCsv } from "@/lib/csv";
import { usageRecords } from "@/lib/dataset";
import { filterUsage } from "@/lib/usage-query";

/** The same records as /api/usage for the same filters, as a CSV download. */
export function GET(request: Request) {
  return handleUsageRequest(
    request,
    (query) =>
      new Response(toCsv(filterUsage(usageRecords, query)), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="service-health-report.csv"',
        },
      }),
  );
}
