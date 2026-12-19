interface SparklineProps {
  values: (number | null)[];
  /** Index where the selected range starts. Earlier points are drawn muted. */
  splitAt?: number;
  /** Text color class for the selected range, e.g. "text-accent". */
  className?: string;
  width?: number;
  height?: number;
}

const PAD = 2;

/**
 * Decorative: the exact figures sit beside it. The scale starts at zero and leaves
 * headroom of twice the first day, so ordinary noise looks flat.
 */
export function Sparkline(props: SparklineProps) {
  const { values, splitAt = 0, className = "text-accent", width = 96, height = 28 } = props;
  const known = values.flatMap((value, index) => (value === null ? [] : [{ value, index }]));
  const [first] = known;
  if (!first || known.length < 3) return null;

  const top = Math.max(first.value * 2, ...known.map((p) => p.value)) || 1;
  const toPoints = (points: typeof known) =>
    points
      .map(({ value, index }) => {
        const x = PAD + (index / (values.length - 1)) * (width - 2 * PAD);
        const y = height - PAD - (value / top) * (height - 2 * PAD);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={`shrink-0 ${className}`}
    >
      <polyline
        points={toPoints(known.filter((p) => p.index <= splitAt))}
        strokeWidth={1.5}
        className="stroke-line-strong"
      />
      <polyline
        points={toPoints(known.filter((p) => p.index >= splitAt))}
        strokeWidth={1.75}
        stroke="currentColor"
      />
    </svg>
  );
}
