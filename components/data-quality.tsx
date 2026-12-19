"use client";

import { useRef } from "react";
import { formatInteger } from "@/lib/format";
import type { DataIssue, DatasetMeta } from "@/lib/types";
import { DataIssueList } from "./data-issue-list";

const ACTIONS: { action: DataIssue["action"]; label: string }[] = [
  { action: "corrected", label: "Corrected" },
  { action: "rejected", label: "Rejected" },
  { action: "set_to_missing", label: "Left blank" },
];

/** A button that opens a side drawer. <dialog> handles focus and the Escape key. */
export function DataQuality({ meta }: { meta: DatasetMeta | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        disabled={!meta}
        onClick={() => dialog.current?.showModal()}
        className="btn-secondary"
      >
        Data quality
        {meta && (
          <span className="rounded bg-raised px-1.5 text-xs text-muted tabular-nums">
            {meta.issues.length}
            <span className="sr-only"> rows adjusted</span>
          </span>
        )}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="data-quality-heading"
        // The drawer's content covers the dialog, so a click on the dialog itself is the backdrop.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="my-0 mr-0 ml-auto h-dvh max-h-none w-full max-w-md border-l border-line bg-panel text-ink shadow-xl backdrop:bg-ink/30"
      >
        {meta && (
          <div className="min-h-full p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <h2 id="data-quality-heading" className="text-lg font-semibold tracking-tight">
                Data quality
              </h2>
              <button type="button" onClick={close} className="btn-secondary">
                Close
              </button>
            </div>
            <p className="mt-3 text-sm text-muted">
              {formatInteger(meta.sourceRows)} source rows became{" "}
              {formatInteger(meta.normalizedRecords)} clean records, one per service per day.
              Nothing was estimated: unusable values are left blank and kept out of the averages.
            </p>

            <dl className="mt-5 grid grid-cols-3 divide-x divide-line rounded-md border border-line">
              {ACTIONS.map(({ action, label }) => (
                <div key={action} className="px-3 py-2.5">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {meta.issues.filter((issue) => issue.action === action).length}
                  </dd>
                </div>
              ))}
            </dl>

            <h3 className="mt-6 text-sm font-medium">What was done</h3>
            <DataIssueList issues={meta.issues} />
          </div>
        )}
      </dialog>
    </>
  );
}
