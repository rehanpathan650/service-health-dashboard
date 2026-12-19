import { BadRequestError, handleApiRequest } from "@/lib/api";
import { datasetMeta, usageRecords } from "@/lib/dataset";
import { buildHealthReport } from "@/lib/health-report";
import type { HealthReportMeta } from "@/lib/types";
import { filterUsage, parseReportQuery } from "@/lib/usage-query";

/** Scores every service and explains why. Defaults to the latest 7 days, riskiest first. */
export function GET(request: Request) {
  return handleApiRequest(request, parseReportQuery, (query) => {
    const { datasetRange, issues } = datasetMeta;
    const data = buildHealthReport(usageRecords, query, datasetRange);
    if (!data) {
      throw new BadRequestError("range_outside_dataset", "There is no data for these dates.", [
        `from, to: the dataset covers ${datasetRange.from} to ${datasetRange.to}`,
      ]);
    }

    const meta: HealthReportMeta = {
      recordCount: filterUsage(usageRecords, { service: query.service, ...data.period }).length,
      dataQualityNotes: issues
        .filter((issue) => !query.service || issue.service === query.service)
        .map(({ date, service, detail }) =>
          [[date, service].filter(Boolean).join(" "), detail].filter(Boolean).join(": "),
        ),
    };
    return { data, meta };
  });
}
