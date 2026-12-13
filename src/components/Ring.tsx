// Countdown / progress ring.
export function Ring({
  value,
  max,
  size = 200,
  stroke = 16,
  color = "var(--color-brand)",
  children,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 250ms linear" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** Simple live waveform bars driven by the mic level. */
export function Wave({ level, color = "var(--color-ink)" }: { level: number; color?: string }) {
  const bars = [0.5, 0.8, 1, 0.7, 0.9, 0.6, 1, 0.75, 0.55];
  return (
    <div className="flex h-12 items-center justify-center gap-1.5" aria-hidden="true">
      {bars.map((b, i) => (
        <span
          key={i}
          className="w-2 rounded-full"
          style={{
            background: color,
            height: `${Math.max(10, Math.min(100, level * b * 140))}%`,
            transition: "height 90ms linear",
          }}
        />
      ))}
    </div>
  );
}
