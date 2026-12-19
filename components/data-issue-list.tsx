import { formatDate } from "@/lib/format";
import type { DataIssue } from "@/lib/types";

export function DataIssueList({ issues }: { issues: DataIssue[] }) {
  return (
    <ul className="mt-2 divide-y divide-line text-sm">
      {issues.map((issue) => (
        <li key={`${issue.date}-${issue.service}-${issue.code}-${issue.detail}`} className="py-3">
          <span className="font-medium">
            {issue.date ? formatDate(issue.date) : "No date"}
            {issue.service && `, ${issue.service}`}
          </span>
          <span className="block text-muted">{issue.detail}</span>
        </li>
      ))}
    </ul>
  );
}
