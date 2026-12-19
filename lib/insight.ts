import { formatChange, formatDate, formatInteger, formatMs, formatPercent } from "./format";
import { HEALTH_RULE } from "./health-rule";
import type { Health, Insight, ServiceSummary } from "./types";

const SEVERITY = { attention: 3, watch: 2, unknown: 1, healthy: 0 } as const;

/** Worst first: by status, then by health score. */
export function compareBySeverity(a: ServiceSummary, b: ServiceSummary): number {
  return (
    SEVERITY[b.health.status] - SEVERITY[a.health.status] ||
    (a.health.healthScore ?? 0) - (b.health.healthScore ?? 0) ||
    a.service.localeCompare(b.service)
  );
}

/** Describes one service in plain English, using only figures from its assessment. */
export function describeService(service: string, health: Health): Insight {
  const { status, current, previous } = health;

  if (!current || !previous) {
    return {
      service,
      status,
      headline: `Not enough history to assess ${service}`,
      whatChanged: "The status check needs 14 days of data up to the chosen end date.",
      whyItMatters: "Without two full weeks, a weekend dip could look like a real change.",
      checkNext: ["Choose a later end date to get a status."],
    };
  }

  const errorText = `error rate went from ${formatPercent(previous.errorRate)} to ${formatPercent(current.errorRate)}`;
  const latencyText = `p95 latency went from ${formatMs(previous.p95Ms)} to ${formatMs(current.p95Ms)}`;

  if (status === "healthy") {
    return {
      service,
      status,
      headline: `${service} is steady`,
      whatChanged: `No change was large enough to flag this week. The ${errorText}, and ${latencyText}.`,
      whyItMatters: "Movements this small are ordinary week-to-week variation.",
      checkNext: ["No action needed today."],
    };
  }

  // Mention every measure that cost points, since several small moves can add up to a flag.
  const { ignoredChange } = HEALTH_RULE;
  const errorsUp = (health.errorRateRatio ?? 1) - 1 > ignoredChange;
  const slower = (health.p95Ratio ?? 1) - 1 > ignoredChange;
  const traffic = health.requestsRatio ?? 1;
  const trafficMoved = Math.abs(traffic - 1) > ignoredChange;

  const changes = [
    ...(errorsUp ? [errorText] : []),
    ...(slower ? [latencyText] : []),
    ...(trafficMoved
      ? [`requests went from ${formatInteger(previous.requests)} to ${formatInteger(current.requests)}`]
      : []),
  ];
  const since = health.worseningSince
    ? ` Every day since ${formatDate(health.worseningSince)} has been worse than normal.`
    : "";

  let whyItMatters = "A large traffic change can signal an upstream problem or a capacity risk.";
  if (errorsUp) {
    whyItMatters = `${formatInteger(current.errors)} requests failed this week, against ${formatInteger(previous.errors)} the week before. ${
      trafficMoved
        ? "Traffic also moved, so load may be part of the cause."
        : `Traffic barely moved (${formatChange(traffic)}), so extra load is unlikely to be the cause.`
    }`;
  } else if (slower) {
    whyItMatters = "Callers are waiting longer, and rising latency can come before rising errors.";
  }

  return {
    service,
    status,
    headline: `${service} is ${describeSymptom(errorsUp, slower, traffic)}`,
    whatChanged: `${sentence(changes)}, week on week.${since}`,
    whyItMatters,
    checkNext: [
      ...(health.worseningSince
        ? [`Deploys and config changes on or just before ${formatDate(health.worseningSince)}.`]
        : []),
      ...(errorsUp && slower
        ? ["Timeouts. Errors and latency rising together often share one slow dependency."]
        : errorsUp
          ? ["The most common error types, and which callers see them."]
          : slower
            ? ["The slowest endpoints and the dependencies behind them."]
            : []),
      ...(trafficMoved ? ["Which callers account for the change in traffic."] : []),
      "Whether the service owner already has an incident open.",
    ],
  };
}

function describeSymptom(errorsUp: boolean, slower: boolean, traffic: number): string {
  if (errorsUp && slower) return "failing more often and getting slower";
  if (errorsUp) return "failing more often";
  if (slower) return "getting slower";
  return traffic >= 1 ? "taking much more traffic" : "losing traffic";
}

function sentence(parts: string[]): string {
  const text =
    parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
