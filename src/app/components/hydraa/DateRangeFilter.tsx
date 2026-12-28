import { DATE_RANGE_PRESETS, type DateRangePreset } from "../../lib/dateRange";

export function DateRangeFilter({
  preset,
  start,
  end,
  onPresetChange,
  onStartChange,
  onEndChange,
}: {
  preset: DateRangePreset;
  start: string;
  end: string;
  onPresetChange: (p: DateRangePreset) => void;
  onStartChange: (v: string) => void;
  onEndChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-wrap">
      <div className="flex items-center gap-0.5 flex-wrap p-1 rounded-2xl bg-muted/70 border border-border w-fit max-w-full">
        {DATE_RANGE_PRESETS.map((p) => (
          <button
            key={p.key}
            onClick={() => onPresetChange(p.key)}
            className={[
              "px-3 py-1.5 rounded-xl text-xs font-medium transition-colors",
              preset === p.key
                ? "bg-card text-foreground shadow-card"
                : "text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5 text-xs">
        <input
          type="date"
          value={start}
          max={end}
          onChange={(e) => onStartChange(e.target.value)}
          className="bg-card border border-border rounded-3xl shadow-card px-3 py-2 text-xs text-foreground tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 transition-colors"
        />
        <span className="text-muted-foreground">–</span>
        <input
          type="date"
          value={end}
          min={start}
          onChange={(e) => onEndChange(e.target.value)}
          className="bg-card border border-border rounded-3xl shadow-card px-3 py-2 text-xs text-foreground tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 transition-colors"
        />
      </div>
    </div>
  );
}

// ─── Record Drink Modal ───────────────────────────────────────────────────────
