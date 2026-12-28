import { RotateCcw, Flame } from "lucide-react";
import { AvgConsumptionIntervalChart, DrinkLegend, DrinkOverlayAreaChart } from "./Charts";
import { WaterVessel } from "./WaterVessel";
import { DrinkTypeIcon, Num, StatCard } from "./primitives";
import { buildDailyAverageIntervalData } from "../../lib/chartData";
import { DRINKS } from "../../lib/drinks";
import { formatMinutesAsDuration } from "../../lib/format";
import type { AppState, DrinkConfig, HydrationRecord } from "../../lib/types";

export interface DashboardPageProps {
  allDrinkKeys: string[];
  allDrinks: Record<string, DrinkConfig>;
  appState: AppState;
  avgIntervalDailyData: ReturnType<typeof buildDailyAverageIntervalData>;
  dailyData: Record<string, any>[];
  firstDrink: HydrationRecord | undefined;
  isDark: boolean;
  lastDrink: HydrationRecord | undefined;
  pct: number;
  reminderRecs: HydrationRecord[];
  timeSinceLast: string;
  today: string;
  todayAvgConsumptionMinutes: number | null;
  todayByType: { dt: string; amount: number }[];
  todayDrinks: HydrationRecord[];
  todayGoal: number;
  todayGoalPct: number;
  todayTotal: number;
  lastDrinkAny: HydrationRecord | undefined;
  onRepeatLast: () => void;
  onRecord: () => void;
  currentStreak: number;
  celebrating: boolean;
}

export function DashboardPage({
  allDrinkKeys,
  allDrinks,
  appState,
  avgIntervalDailyData,
  dailyData,
  firstDrink,
  isDark,
  lastDrink,
  pct,
  reminderRecs,
  timeSinceLast,
  today,
  todayAvgConsumptionMinutes,
  todayByType,
  todayDrinks,
  todayGoal,
  todayGoalPct,
  todayTotal,
  lastDrinkAny,
  onRepeatLast,
  onRecord,
  currentStreak,
  celebrating,
}: DashboardPageProps) {
  const lastCfg = lastDrinkAny
    ? (allDrinks[lastDrinkAny.drinkType] ?? DRINKS.water)
    : null;
  return (
    <div className="space-y-5">
      {/* progress */}
      <section className="relative overflow-hidden bg-card border border-border rounded-3xl shadow-card p-5 sm:p-8">
        <div className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col-reverse md:flex-row md:items-center gap-6 md:gap-12">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-3 mb-3">
              <p className="text-sm font-medium text-muted-foreground">
                Total intake · Today
              </p>
              {currentStreak > 0 && (
                <span
                  className="flex items-center gap-1.5 pl-2 pr-3 py-1 rounded-full bg-primary/12 text-primary text-xs font-semibold"
                  title="Days in a row you reached your goal"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <Num>
                    {currentStreak}-day streak
                  </Num>
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2.5 mb-3">
              <Num className="text-6xl sm:text-7xl font-semibold tracking-[-0.04em] leading-none text-foreground">
                {todayTotal}
              </Num>
              <Num className="text-base sm:text-lg text-muted-foreground">
                / {todayGoal} ml
              </Num>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground mb-6">
              <Num>
                <span className="font-semibold text-primary">
                  {Math.round(todayGoalPct)}%
                </span>{" "}
                of daily goal
              </Num>
              <Num>
                <span className="font-semibold text-foreground">
                  {Math.max(todayGoal - todayTotal, 0)} ml
                </span>{" "}
                remaining
              </Num>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 sm:divide-x divide-border border-y border-border py-4">
              {[
                { l: "Drinks", v: todayDrinks.length },
                { l: "Since last", v: timeSinceLast },
                {
                  l: "First",
                  v: firstDrink ? firstDrink.time.slice(0, 5) : "—",
                },
                {
                  l: "Last",
                  v: lastDrink ? lastDrink.time.slice(0, 5) : "—",
                },
              ].map(({ l, v }) => (
                <div key={l} className="sm:px-3 sm:first:pl-0 sm:last:pr-0 min-w-0">
                  <p className="text-xs text-muted-foreground mb-1.5 truncate">
                    {l}
                  </p>
                  <Num className="block text-base sm:text-xl font-semibold tracking-[-0.015em] text-foreground truncate">
                    {v}
                  </Num>
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {lastDrinkAny && lastCfg ? (
                <button
                  onClick={onRepeatLast}
                  className="flex items-center gap-2 pl-2 pr-4 py-2 rounded-full border border-border bg-card text-sm font-medium text-foreground hover:bg-muted shadow-card"
                  title="Log the same drink again"
                >
                  <span
                    className="grid place-items-center w-6 h-6 rounded-full"
                    style={{
                      background:
                        (isDark ? lastCfg.colorDark : lastCfg.colorLight) + "26",
                      color: isDark ? lastCfg.colorDark : lastCfg.colorLight,
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </span>
                  Again:{" "}
                  <Num className="font-semibold">{lastDrinkAny.amount} ml</Num>{" "}
                  {lastCfg.label.toLowerCase()}
                </button>
              ) : (
                <button
                  onClick={onRecord}
                  className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold shadow-card hover:brightness-110"
                >
                  Log your first drink
                </button>
              )}
            </div>
            {todayByType.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {todayByType.map(({ dt, amount }) => {
                  const cfg = allDrinks[dt] ?? DRINKS.water;
                  const color = isDark ? cfg.colorDark : cfg.colorLight;
                  return (
                    <div
                      key={dt}
                      className="flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full bg-muted/70 text-sm"
                    >
                      <span
                        className="grid place-items-center w-6 h-6 rounded-full shrink-0"
                        style={{ background: color + "26", color }}
                      >
                        <DrinkTypeIcon
                          iconName={cfg.iconName}
                          className="w-3.5 h-3.5"
                        />
                      </span>
                      <span className="text-foreground font-medium">
                        {allDrinks[dt]?.label ?? dt}
                      </span>
                      <Num className="text-muted-foreground">{amount} ml</Num>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="relative mx-auto md:mx-0 shrink-0">
          {celebrating && (
            <>
              <span className="hydraa-ripple" />
              <span className="hydraa-ripple" style={{ animationDelay: "0.5s" }} />
              <span className="hydraa-ripple" style={{ animationDelay: "1s" }} />
            </>
          )}
          <WaterVessel
            pct={todayGoalPct}
            className="w-36 h-36 sm:w-44 sm:h-44 md:w-52 md:h-52"
          >
            <span className="rounded-full bg-card/85 backdrop-blur px-3.5 py-1.5 shadow-card">
              <Num className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-foreground">
                {Math.round(todayGoalPct)}%
              </Num>
            </span>
          </WaterVessel>
          </div>
        </div>
      </section>
      {/* stat row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border border border-border rounded-3xl overflow-hidden shadow-card">
        <StatCard
          label="Water today"
          value={`${todayByType.find((x) => x.dt === "water")?.amount ?? 0} ml`}
          sub={
            todayTotal > 0
              ? `${Math.round(((todayByType.find((x) => x.dt === "water")?.amount ?? 0) / todayTotal) * 100)}% of everything you drank`
              : "No drinks yet"
          }
        />
        <StatCard
          label="Avg interval today"
          value={formatMinutesAsDuration(todayAvgConsumptionMinutes)}
          sub={
            todayAvgConsumptionMinutes === null
              ? "Need at least 2 drink entries"
              : `${todayDrinks.length} drink entries today`
          }
        />
        <StatCard
          label="Reminder every"
          value={`${appState.reminderInterval} min`}
          sub={appState.reminderEnabled ? "Active" : "Paused"}
        />
        <StatCard
          label="Reminders today"
          value={String(reminderRecs.length)}
          sub={`${reminderRecs.filter((r) => r.type === "drink").length} done · ${reminderRecs.filter((r) => r.type === "snooze").length} snoozed · ${reminderRecs.filter((r) => r.type === "skip").length} skipped`}
        />
      </div>

      {/* 7-day chart */}
      <div className="bg-card border border-border rounded-3xl shadow-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
          <div>
            <p className="font-semibold text-foreground text-base tracking-[-0.01em]">
              Last 7 days · All beverages
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Daily intake per drink type
            </p>
          </div>
          <DrinkLegend
            data={dailyData}
            drinkKeys={allDrinkKeys}
            drinks={allDrinks}
            isDark={isDark}
          />
        </div>
        <DrinkOverlayAreaChart
          data={dailyData}
          drinkKeys={allDrinkKeys}
          drinks={allDrinks}
          isDark={isDark}
          goalLine={todayGoal}
        />
        <p className="text-xs text-muted-foreground mt-2">
          Dashed line = today's goal ({todayGoal} ml)
        </p>
      </div>

      <div className="bg-card border border-border rounded-3xl shadow-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
          <div>
            <p className="font-semibold text-foreground text-base tracking-[-0.01em]">
              Average consumption interval · Last 7 days
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Average minutes between consecutive drink entries per day
            </p>
          </div>
        </div>
        <AvgConsumptionIntervalChart
          data={avgIntervalDailyData}
          isDark={isDark}
        />
      </div>
    </div>
  );
}
