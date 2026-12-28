import { SkipForward } from "lucide-react";
import { WaterVessel } from "./WaterVessel";
import { Num } from "./primitives";

export function ReminderModal({
  onDrink,
  onSnooze,
  onSkip,
  snoozeDurations,
  todayTotal,
  dailyGoal,
  amountPresets,
}: {
  onDrink: (ml: number) => void;
  onSnooze: (min: number) => void;
  onSkip: () => void;
  snoozeDurations: number[];
  todayTotal: number;
  dailyGoal: number;
  amountPresets: number[];
}) {
  // All drinks count toward the daily goal.
  const pct = dailyGoal > 0 ? Math.min((todayTotal / dailyGoal) * 100, 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[oklch(0.14_0.03_250/0.5)] backdrop-blur-sm" />
      <div className="relative w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto bg-popover border border-border rounded-3xl shadow-pop z-10 hydraa-rise">
        <div className="px-6 pt-6 pb-5">
          {/* heading + progress */}
          <div className="flex items-center gap-4 mb-6">
            <WaterVessel pct={pct} className="w-16 h-16" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-semibold text-foreground text-lg tracking-[-0.01em]">
                  Time to drink water
                </p>
                <Num className="text-sm font-semibold text-primary">
                  {Math.round(pct)}%
                </Num>
              </div>
              <Num className="text-sm text-muted-foreground block mt-0.5">
                {todayTotal} / {dailyGoal} ml today
              </Num>
            </div>
          </div>

          {/* ── Drink Now ── */}
          <p className="text-xs font-medium text-muted-foreground mb-2">
            Drink Now
          </p>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 mb-5">
            {amountPresets.map((ml) => (
              <button
                key={ml}
                onClick={() => onDrink(ml)}
                className="flex flex-col items-center py-3 rounded-2xl border border-border hover:border-primary hover:bg-primary/10 transition-all group"
              >
                <Num className="font-semibold text-sm text-foreground group-hover:text-primary leading-none">
                  {ml}
                </Num>
                <span className="text-xs text-muted-foreground mt-0.5">ml</span>
              </button>
            ))}
          </div>

          {/* ── Snooze ── */}
          <p className="text-xs font-medium text-muted-foreground mb-2">
            Snooze
          </p>
          <div className="grid grid-cols-4 gap-1.5 mb-4">
            {snoozeDurations.map((min) => (
              <button
                key={min}
                onClick={() => onSnooze(min)}
                className="py-2.5 rounded-xl border border-border hover:border-primary hover:bg-muted text-foreground text-xs font-medium transition-all"
              >
                <Num>{min < 60 ? `${min}m` : `${min / 60}h`}</Num>
              </button>
            ))}
          </div>

          {/* ── Skip ── */}
          <button
            onClick={onSkip}
            className="w-full py-2.5 rounded-xl text-muted-foreground text-xs font-medium hover:text-foreground hover:bg-muted transition-colors flex items-center justify-center gap-1.5"
          >
            <SkipForward className="w-3.5 h-3.5" /> Skip this reminder
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Settings Page ────────────────────────────────────────────────────────────
