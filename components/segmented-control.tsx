interface SegmentedControlProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  /** null when the current state matches none of the options. */
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>(props: SegmentedControlProps<T>) {
  const { label, options, value, onChange, className = "" } = props;
  return (
    <div
      role="group"
      aria-label={label}
      className={`inline-flex h-9 gap-0.5 rounded-md border border-line bg-raised p-0.5 ${className}`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="flex-1 rounded-[5px] px-2 text-sm whitespace-nowrap sm:px-3 text-muted transition-colors hover:text-ink active:bg-line aria-pressed:bg-panel aria-pressed:font-medium aria-pressed:text-accent aria-pressed:shadow-panel"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
