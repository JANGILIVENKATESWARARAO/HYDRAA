import { useState } from "react";
import { Droplet } from "lucide-react";
import { WaterVessel } from "./WaterVessel";
import { Num } from "./primitives";
import { normalizeHHMM } from "../../lib/quietHours";
import type { AppState } from "../../lib/types";

const GOAL_PRESETS = [2000, 2500, 3000, 3500];
const INTERVAL_PRESETS = [30, 45, 60, 90];

/** First-run setup: daily goal, reminder rhythm and quiet hours. */
export function OnboardingModal({
  defaults,
  onFinish,
  onSkip,
}: {
  defaults: AppState;
  onFinish: (values: {
    dailyGoal: number;
    reminderInterval: number;
    quietHoursEnabled: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
  }) => void;
  onSkip: () => void;
}) {
  const [goal, setGoal] = useState(defaults.dailyGoal || 2500);
  const [interval, setReminderEvery] = useState(defaults.reminderInterval || 30);
  const [quiet, setQuiet] = useState(true);
  const [quietStart, setQuietStart] = useState(defaults.quietHoursStart);
  const [quietEnd, setQuietEnd] = useState(defaults.quietHoursEnd);
  const glasses = Math.round(goal / 250);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-[oklch(0.14_0.03_250/0.55)] backdrop-blur-sm" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hydraa-onboarding-title"
        className="relative w-full sm:max-w-md max-h-[100dvh] overflow-y-auto bg-popover border border-border rounded-t-3xl sm:rounded-3xl shadow-pop hydraa-rise"
      >
        <div className="px-6 pt-7 pb-6">
          <div className="flex items-center gap-4 mb-6">
            <WaterVessel pct={45} className="w-16 h-16" />
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.2em] text-primary">
                <Droplet className="w-3.5 h-3.5" /> HYDRAA
              </p>
              <h2
                id="hydraa-onboarding-title"
                className="text-2xl font-semibold tracking-[-0.02em] text-foreground"
              >
                Let&apos;s set you up
              </h2>
            </div>
          </div>

          <p className="text-sm font-medium text-foreground mb-1">Daily goal</p>
          <p className="text-xs text-muted-foreground mb-3">
            All drinks count. About{" "}
            <Num className="font-semibold text-foreground">{glasses}</Num>{" "}
            glasses of 250 ml.
          </p>
          <div className="grid grid-cols-4 gap-2 mb-3">
            {GOAL_PRESETS.map((g) => (
              <button
                key={g}
                onClick={() => setGoal(g)}
                className={[
                  "py-2.5 rounded-xl border text-sm font-semibold tabular-nums transition-colors",
                  goal === g
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-foreground hover:bg-muted",
                ].join(" ")}
              >
                {(g / 1000).toFixed(1)} L
              </button>
            ))}
          </div>
          <input
            type="range"
            min={1000}
            max={5000}
            step={100}
            value={goal}
            onChange={(e) => setGoal(Number(e.target.value))}
            className="w-full mb-1"
            aria-label="Daily goal in ml"
          />
          <Num className="block text-right text-xs text-muted-foreground mb-6">
            {goal} ml
          </Num>

          <p className="text-sm font-medium text-foreground mb-3">
            Remind me every
          </p>
          <div className="grid grid-cols-4 gap-2 mb-6">
            {INTERVAL_PRESETS.map((m) => (
              <button
                key={m}
                onClick={() => setReminderEvery(m)}
                className={[
                  "py-2.5 rounded-xl border text-sm font-semibold tabular-nums transition-colors",
                  interval === m
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-foreground hover:bg-muted",
                ].join(" ")}
              >
                {m}m
              </button>
            ))}
          </div>

          <label className="flex items-center justify-between gap-3 mb-3 cursor-pointer">
            <span>
              <span className="block text-sm font-medium text-foreground">
                Quiet hours
              </span>
              <span className="block text-xs text-muted-foreground">
                No reminders while you sleep
              </span>
            </span>
            <input
              type="checkbox"
              checked={quiet}
              onChange={(e) => setQuiet(e.target.checked)}
              className="w-5 h-5 accent-[var(--primary)]"
            />
          </label>
          {quiet && (
            <div className="grid grid-cols-2 gap-3 mb-6">
              <input
                type="time"
                value={quietStart}
                onChange={(e) => setQuietStart(e.target.value)}
                aria-label="Quiet hours start"
                className="bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground tabular-nums focus:outline-none focus:border-primary"
              />
              <input
                type="time"
                value={quietEnd}
                onChange={(e) => setQuietEnd(e.target.value)}
                aria-label="Quiet hours end"
                className="bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground tabular-nums focus:outline-none focus:border-primary"
              />
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end mt-2">
            <button
              onClick={onSkip}
              className="px-5 py-3 rounded-full text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              Skip for now
            </button>
            <button
              onClick={() =>
                onFinish({
                  dailyGoal: goal,
                  reminderInterval: interval,
                  quietHoursEnabled: quiet,
                  quietHoursStart: normalizeHHMM(quietStart, "22:00"),
                  quietHoursEnd: normalizeHHMM(quietEnd, "07:00"),
                })
              }
              className="px-7 py-3 rounded-full bg-primary text-primary-foreground text-sm font-semibold shadow-card hover:brightness-110"
            >
              Start tracking
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
