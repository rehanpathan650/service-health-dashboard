/** Small line icons. All decorative: the text beside them carries the meaning. */
const PATHS = {
  chevronRight: "M6 3.5 10.5 8 6 12.5",
  arrowUp: "M8 13V3M3.75 7.25 8 3l4.25 4.25",
  arrowDown: "M8 3v10m4.25-4.25L8 13 3.75 8.75",
  sort: "M5 6.5 8 3.5l3 3M5 9.5l3 3 3-3",
  search: "M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM10.5 10.5 14 14",
  download: "M8 2.5v7.5M4.75 7 8 10.25 11.25 7M3 13.25h10",
  alert: "M8 2 14.5 13.5h-13L8 2Zm0 4.5v3m0 1.9v.1",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
