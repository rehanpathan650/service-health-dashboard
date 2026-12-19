import type { HealthStatus } from "@/lib/types";

const STATUS: Record<HealthStatus, { label: string; icon: string; className: string }> = {
  attention: {
    label: "Critical",
    icon: "▲",
    className: "border-attention/25 bg-attention-soft text-attention",
  },
  watch: { label: "Watch", icon: "◆", className: "border-watch/25 bg-watch-soft text-watch" },
  healthy: {
    label: "Healthy",
    icon: "●",
    className: "border-healthy/20 bg-healthy-soft text-healthy",
  },
  unknown: {
    label: "Not enough history",
    icon: "○",
    className: "border-line bg-raised text-muted",
  },
};

interface HealthBadgeProps {
  status: HealthStatus;
  /** Health score to show after the label. */
  score?: number | null;
}

export function HealthBadge({ status, score = null }: HealthBadgeProps) {
  const { label, icon, className } = STATUS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${className}`}
    >
      <span aria-hidden="true" className="text-[0.55rem]">
        {icon}
      </span>
      {label}
      {score !== null && <span className="tabular-nums">{score}</span>}
    </span>
  );
}
