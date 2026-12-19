import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumb } from "@/components/breadcrumb";
import { ChartSkeleton } from "@/components/dashboard-skeleton";
import { DataIssueList } from "@/components/data-issue-list";
import { HealthBadge } from "@/components/health-badge";
import { MetricCards } from "@/components/metric-cards";
import { TrendSection } from "@/components/trend-section";
import { datasetMeta, usageRecords } from "@/lib/dataset";
import { formatDate, formatRange } from "@/lib/format";
import { describeService } from "@/lib/insight";
import { requireAdmin } from "@/lib/require-admin";
import { buildSummary } from "@/lib/summary";

type Props = { params: Promise<{ serviceId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { serviceId } = await params;
  return { title: serviceId, description: `Reliability, latency and usage for ${serviceId}.` };
}

export default async function ServicePage({ params }: Props) {
  await requireAdmin();
  const { serviceId } = await params;
  const { datasetRange, issues } = datasetMeta;

  const week = buildSummary(usageRecords, { service: serviceId }, datasetRange);
  const fullRange = buildSummary(usageRecords, { service: serviceId, ...datasetRange }, datasetRange);
  const summary = week.services[0];
  if (!summary || !week.range) notFound();

  const { health, region } = summary;
  const insight = describeService(serviceId, health);
  const serviceIssues = issues.filter((issue) => issue.service === serviceId);

  return (
    <>
      <header>
        <Breadcrumb current={serviceId} />
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">{serviceId}</h1>
          <HealthBadge status={health.status} />
          {health.healthScore !== null && (
            <span className="text-sm text-muted">
              Health score{" "}
              <span className="font-medium text-ink tabular-nums">{health.healthScore}/100</span>
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-muted">Runs in {region}</p>
      </header>

      <section aria-labelledby="glance-heading">
        <h2 id="glance-heading" className="mb-3 font-semibold tracking-tight">
          At a glance{" "}
          <span className="text-sm font-normal tracking-normal text-muted">
            latest 7 days, {formatRange(week.range)}
          </span>
        </h2>
        <MetricCards summary={week} />
      </section>

      <div className="grid gap-5 lg:grid-cols-5">
        <section aria-labelledby="insight-heading" className="panel p-5 sm:p-6 lg:col-span-3">
          <h2 id="insight-heading" className="text-sm text-muted">
            Operational insight
          </h2>
          <p className="mt-2 text-lg font-semibold tracking-tight">{insight.headline}</p>
          <h3 className="mt-4 text-sm font-medium">What changed</h3>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">
            {insight.whatChanged}
          </p>
          <h3 className="mt-4 text-sm font-medium">Why it matters</h3>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">
            {insight.whyItMatters}
          </p>
          <h3 className="mt-4 text-sm font-medium">What makes up the score</h3>
          <ul className="mt-1 space-y-1 text-sm leading-relaxed text-muted">
            {health.factors.map((factor) => (
              <li key={factor}>{factor}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="checks-heading" className="panel p-5 sm:p-6 lg:col-span-2">
          <h2 id="checks-heading" className="text-sm text-muted">
            Recommended next checks
          </h2>
          <ul className="mt-2 divide-y divide-line text-sm">
            {insight.checkNext.map((check) => (
              <li key={check} className="py-3 leading-relaxed">
                {check}
              </li>
            ))}
          </ul>
          <p className="border-t border-line pt-3 text-xs text-muted">
            Suggestions based on the trend. This data can&apos;t confirm a cause.
          </p>
        </section>
      </div>

      <Suspense fallback={<ChartSkeleton />}>
        <TrendSection
          series={fullRange.series}
          context={`${serviceId}, all 30 days`}
          marker={
            health.worseningSince
              ? {
                  date: health.worseningSince,
                  label: `Worse since ${formatDate(health.worseningSince)}`,
                }
              : undefined
          }
        />
      </Suspense>

      {serviceIssues.length > 0 && (
        <details className="panel px-5 py-4 text-sm sm:px-6">
          <summary className="w-fit rounded-sm font-medium hover:text-accent">
            {serviceIssues.length} data{" "}
            {serviceIssues.length === 1 ? "correction" : "corrections"} for this service
          </summary>
          <DataIssueList issues={serviceIssues} />
        </details>
      )}
    </>
  );
}
