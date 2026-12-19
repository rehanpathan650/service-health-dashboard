"use client";

import { useState } from "react";
import { formatInteger } from "@/lib/format";
import { Icon } from "./icons";
import { readApiError } from "./use-api";

type ExportState =
  | { status: "idle" | "working" }
  | { status: "done"; rows: number }
  | { status: "failed"; message: string };

interface ExportButtonProps {
  /** Filters for /api/export, including the dates on screen. null when nothing matches. */
  query: string | null;
}

/** Render with key={query}, so an old result never sits beside new filters. */
export function ExportButton({ query }: ExportButtonProps) {
  const [state, setState] = useState<ExportState>({ status: "idle" });

  async function exportCsv() {
    setState({ status: "working" });
    try {
      const response = await fetch(`/api/export?${query}`);
      if (!response.ok) {
        const { message } = await readApiError(response);
        setState({ status: "failed", message });
        return;
      }
      const csv = await response.text();
      download(csv);
      setState({ status: "done", rows: csv.trimEnd().split("\r\n").length - 1 });
    } catch {
      setState({ status: "failed", message: "Check your connection and try again." });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p role="status" className="text-sm">
        {state.status === "done" && (
          <span className="text-muted">Exported {formatInteger(state.rows)} rows</span>
        )}
        {state.status === "failed" && (
          <span className="text-attention">Export failed. {state.message}</span>
        )}
      </p>
      <button
        type="button"
        onClick={exportCsv}
        disabled={query === null || state.status === "working"}
        className="btn-secondary"
      >
        <Icon name="download" />
        {state.status === "working"
          ? "Exporting"
          : state.status === "failed"
            ? "Retry export"
            : "Export CSV"}
      </button>
    </div>
  );
}

function download(csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "service-health-report.csv";
  link.click();
  // Give the browser time to start reading the file before releasing it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
