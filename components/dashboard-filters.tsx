"use client";

import { useEffect, useRef, useState } from "react";
import { addDays, isIsoDate } from "@/lib/dates";
import { formatLongDate, formatRange } from "@/lib/format";
import type { DateRange } from "@/lib/types";
import { Icon } from "./icons";
import { SegmentedControl } from "./segmented-control";

interface DashboardFiltersProps {
  services: string[];
  datasetRange: DateRange;
  /** The range the API actually used, including its defaults. */
  activeRange: DateRange | null;
  params: URLSearchParams;
  /** Hides the service and search filters, for views that pick services themselves. */
  datesOnly?: boolean;
  onChange: (patch: Record<string, string | null>) => void;
  onReset: () => void;
}

const PRESETS = ["7", "14", "30"] as const;

export function DashboardFilters(props: DashboardFiltersProps) {
  const { services, datasetRange, activeRange, params, onReset, datesOnly = false } = props;
  const [rejectedDate, setRejectedDate] = useState<string | null>(null);
  const onChange = (patch: Record<string, string | null>) => {
    setRejectedDate(null);
    props.onChange(patch);
  };
  // Dates beyond the dataset show as its first or last day, which is what the API uses.
  const requestedFrom = params.get("from") ?? activeRange?.from ?? "";
  const requestedTo = params.get("to") ?? activeRange?.to ?? "";
  const from =
    requestedFrom && requestedFrom < datasetRange.from ? datasetRange.from : requestedFrom;
  const to = requestedTo > datasetRange.to ? datasetRange.to : requestedTo;

  const presetStart = (days: string) => addDays(datasetRange.to, 1 - Number(days));
  const preset = PRESETS.find((days) => from === presetStart(days) && to === datasetRange.to);

  const activeCount = [
    !datesOnly && params.has("service"),
    !datesOnly && params.has("search"),
    params.has("from") || params.has("to"),
  ].filter(Boolean).length;

  return (
    <form
      role="search"
      aria-label="Filter services"
      onSubmit={(event) => event.preventDefault()}
      className={`panel grid grid-cols-2 items-end gap-3 p-4 md:grid-cols-4 ${
        datesOnly
          ? "lg:grid-cols-[12rem_12rem_auto_auto] lg:justify-start"
          : "lg:grid-cols-[1.1fr_1.1fr_1fr_1fr_auto_auto]"
      }`}
    >
      {!datesOnly && (
        <>
          <Field label="Service">
            <select
              className="control"
              value={params.get("service") ?? ""}
              onChange={(event) => onChange({ service: event.target.value })}
            >
              <option value="">All services</option>
              {services.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </Field>

          <Field label="Search">
            <span className="relative block">
              <Icon
                name="search"
                className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted"
              />
              <SearchInput
                value={params.get("search") ?? ""}
                onCommit={(search) => onChange({ search })}
              />
            </span>
          </Field>
        </>
      )}

      {/* Moving one date past the other drags the other along, so a range is never inverted. */}
      <Field label="From" className="max-[359px]:col-span-2">
        <DateInput
          value={from}
          bounds={datasetRange}
          onReject={setRejectedDate}
          onCommit={(next) => onChange({ from: next, to: to > next ? to : next })}
        />
      </Field>
      <Field label="To" className="max-[359px]:col-span-2">
        <DateInput
          value={to}
          bounds={datasetRange}
          onReject={setRejectedDate}
          onCommit={(next) => onChange({ from: from && from < next ? from : next, to: next })}
        />
      </Field>

      <SegmentedControl
        label="Quick date ranges"
        className="md:col-span-2 lg:col-span-1"
        options={PRESETS.map((days) => ({ value: days, label: `${days}d` }))}
        value={preset ?? null}
        onChange={(days) => onChange({ from: presetStart(days), to: datasetRange.to })}
      />

      <button
        type="button"
        onClick={() => {
          setRejectedDate(null);
          onReset();
        }}
        disabled={activeCount === 0}
        className="btn-secondary md:col-span-2 lg:col-span-1"
      >
        Reset
        {activeCount > 0 && (
          <span className="rounded bg-accent-soft px-1.5 text-xs text-accent tabular-nums">
            {activeCount}
            <span className="sr-only"> active {activeCount === 1 ? "filter" : "filters"}</span>
          </span>
        )}
      </button>

      {rejectedDate && (
        <p role="alert" className="col-span-full text-sm text-attention">
          There is no data for {formatLongDate(rejectedDate)}. Choose a date within{" "}
          {formatRange(datasetRange)}.
        </p>
      )}
    </form>
  );
}

function Field(props: { label: string; className?: string; children: React.ReactNode }) {
  const { label, className = "", children } = props;
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 text-xs font-medium text-muted ${className}`}>
      {label}
      {children}
    </label>
  );
}

/**
 * Holds typed text locally and updates the URL shortly after typing stops. Leaving
 * the box commits at once and goes back to showing the URL, so a reset clears it.
 */
function SearchInput({ value, onCommit }: { value: string; onCommit: (text: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <input
      type="search"
      maxLength={50}
      placeholder="e.g. api"
      value={draft ?? value}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => onCommit(text.trim()), 250);
      }}
      onBlur={() => {
        clearTimeout(timer.current);
        if (draft !== null) onCommit(draft.trim());
        setDraft(null);
      }}
      className="control pl-8"
    />
  );
}

interface DateInputProps {
  value: string;
  bounds: DateRange;
  onCommit: (date: string) => void;
  /** Called with a complete date the dataset does not cover. */
  onReject: (date: string) => void;
}

/**
 * A date picked in the calendar applies at once. A typed date waits for Enter or for leaving
 * the field, because the browser reports every step: typing "15" first reports the 1st.
 */
function DateInput({ value, bounds, onCommit, onReject }: DateInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const isTyping = useRef(false);

  function apply(date: string | null) {
    isTyping.current = false;
    setDraft(null);
    if (date === null || date === value || !isIsoDate(date)) return;
    if (date < bounds.from || date > bounds.to) onReject(date);
    else onCommit(date);
  }

  return (
    <input
      type="date"
      min={bounds.from}
      max={bounds.to}
      value={draft ?? value}
      onPointerDown={() => {
        isTyping.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") apply(draft);
        else isTyping.current = true;
      }}
      onChange={(event) => {
        if (isTyping.current) setDraft(event.target.value);
        else apply(event.target.value);
      }}
      onBlur={() => apply(draft)}
      className="control tabular-nums"
    />
  );
}
