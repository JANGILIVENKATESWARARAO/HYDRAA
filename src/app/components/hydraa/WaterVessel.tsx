// ── Water vessel: a glass that fills to the share of today's goal
export const WAVE_PATH = "M0 7 Q 25 0 50 7 T 100 7 T 150 7 T 200 7 V 14 H 0 Z";

export function WaterVessel({
  pct,
  className = "",
  children,
}: {
  pct: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const level = Math.max(0, Math.min(Number.isFinite(pct) ? pct : 0, 100));
  return (
    <div
      className={`hydraa-vessel shrink-0 ${className}`}
      role="img"
      aria-label={`${Math.round(level)}% of daily goal`}
    >
      <div className="hydraa-liquid" style={{ height: `${level}%` }}>
        {level > 0 && level < 100 && (
          <>
            <svg
              className="hydraa-wave hydraa-wave--back"
              viewBox="0 0 200 14"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d={WAVE_PATH} style={{ fill: "var(--water)" }} />
            </svg>
            <svg
              className="hydraa-wave"
              viewBox="0 0 200 14"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d={WAVE_PATH} style={{ fill: "var(--water)" }} />
            </svg>
          </>
        )}
        {level > 14 && (
          <>
            <span
              className="hydraa-bubble"
              style={{ width: "6%", aspectRatio: "1", left: "26%", bottom: "24%" }}
            />
            <span
              className="hydraa-bubble"
              style={{
                width: "4%",
                aspectRatio: "1",
                left: "64%",
                bottom: "40%",
                animationDelay: "1.3s",
              }}
            />
          </>
        )}
      </div>
      {children && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
          {children}
        </div>
      )}
    </div>
  );
}

// ─── Chart tooltip ────────────────────────────────────────────────────────────
