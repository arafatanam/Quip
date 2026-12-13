// Quip mark: a speech bubble whose tail turns it into a "Q", with a spark inside.
export function QuipMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="30" cy="30" r="24" fill="#FF8A00" />
      <path d="M44 44 L58 58 L40 52 Z" fill="#FF8A00" />
      <circle cx="30" cy="30" r="13" fill="#FFF8F0" />
      <path d="M31 21 L25 32 H30 L28 40 L35 28 H30 Z" fill="#1F1B2E" />
    </svg>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <QuipMark size={size} />
      <span className="font-display font-extrabold tracking-tight" style={{ fontSize: size * 0.8 }}>
        quip
      </span>
    </span>
  );
}
