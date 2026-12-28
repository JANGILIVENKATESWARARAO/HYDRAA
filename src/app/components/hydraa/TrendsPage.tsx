import { AvgConsumptionIntervalChart, DrinkGroupedBarChart, DrinkHourlyChart, DrinkLegend, DrinkLineChart } from "./Charts";
import { DateRangeFilter } from "./DateRangeFilter";
import { GoalCalendar } from "./GoalCalendar";
import { DrinkDot, Num, StatCard } from "./primitives";
import { buildRangedAverageIntervalData } from "../../lib/chartData";
import type { DateRangePreset } from "../../lib/dateRange";
import type { AppState, DrinkConfig, HydrationRecord } from "../../lib/types";

export interface TrendsPageProps {
  allDrinkKeys: string[];
  allDrinks: Record<string, DrinkConfig>;
  dateRangeEnd: string;
  dateRangePreset: DateRangePreset;
  dateRangeStart: string;
  handlePresetChange: (preset: DateRangePreset) => void;
  handleRangeEndChange: (value: string) => void;
  handleRangeStartChange: (value: string) => void;
  isDark: boolean;
  rangedByType: { dt: string; amount: number }[];
  rangedRecords: HydrationRecord[];
  rangedTotal: number;
  todayGoal: number;
  trendsAvgIntervalData: ReturnType<typeof buildRangedAverageIntervalData>;
  trendsChartData: Record<string, any>[];
  trendsUseDaily: boolean;
  currentStreak: number;
  bestStreak: number;
  state: AppState;
  goalForDate: (date: string) => number;
}

export function TrendsPage({
  allDrinkKeys,
  allDrinks,
  dateRangeEnd,
  dateRangePreset,
  dateRangeStart,
  handlePresetChange,
  handleRangeEndChange,
  handleRangeStartChange,
  isDark,
  rangedByType,
  rangedRecords,
  rangedTotal,
  todayGoal,
  trendsAvgIntervalData,
  trendsChartData,
  trendsUseDaily,
  currentStreak,
  bestStreak,
  state,
  goalForDate,
}: TrendsPageProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3">
        <div>
          <h2 className="font-semibold text-foreground text-2xl tracking-[-0.02em]">
            Trends
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            All beverages tracked over time
          </p>
        </div>
        <DateRangeFilter
          preset={dateRangePreset}
          start={dateRangeStart}
          end={dateRangeEnd}
          onPresetChange={handlePresetChange}
          onStartChange={handleRangeStartChange}
          onEndChange={handleRangeEndChange}
        />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-px bg-border border border-border rounded-3xl overflow-hidden shadow-card">
        <StatCard
          label="Current streak"
          value={`${currentStreak} ${currentStreak === 1 ? "day" : "days"}`}
          sub="Days in a row at or above goal"
        />
        <StatCard
          label="Best streak"
          value={`${bestStreak} ${bestStreak === 1 ? "day" : "days"}`}
          sub="All time"
        />
        <StatCard
          label="Water"
          value={`${((rangedByType.find((x) => x.dt === "water")?.amount ?? 0) / 1000).toFixed(2)} L`}
        />
        <StatCard
          label="Total beverages"
          value={`${(rangedTotal / 1000).toFixed(2)} L`}
          sub={`${rangedRecords.filter((r) => r.type === "drink").length} entries`}
        />
        <StatCard
          label="Reminders"
          value={String(
            rangedRecords.filter((r) => r.source === "reminder").length,
          )}
          sub={`${rangedRecords.filter((r) => r.type === "snooze").length} snoozed · ${rangedRecords.filter((r) => r.type === "skip").length} skipped`}
        />
        <StatCard
          label="Manual entries"
          value={String(
            rangedRecords.filter(
              (r) => r.type === "drink" && r.source === "manual",
            ).length,
          )}
        />
      </div>

      {/* primary chart — daily or monthly depending on range */}
      <div className="bg-card border border-border rounded-3xl shadow-card p-5 sm:p-6">
        <p className="font-semibold text-foreground text-base tracking-[-0.01em]">
          Goal calendar
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 mb-4">
          Last 12 weeks. Hover a day to see its total.
        </p>
        <GoalCalendar state={state} goalForDate={goalForDate} />
      </div>

      <div className="bg-card border border-border rounded-3xl shadow-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
          <div>
            <p className="font-semibold text-foreground text-base tracking-[-0.01em]">
              All Beverages
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {trendsUseDaily ? "Daily" : "Monthly"} totals · dashed
              line = daily goal
            </p>
          </div>
          <DrinkLegend
            data={trendsChartData}
            drinkKeys={allDrinkKeys}
            drinks={allDrinks}
            isDark={isDark}
          />
        </div>
        {trendsUseDaily ? (
          <DrinkGroupedBarChart
            data={trendsChartData}
            drinkKeys={allDrinkKeys}
            drinks={allDrinks}
            isDark={isDark}
            height={220}
            goalLine={todayGoal}
          />
        ) : (
          <DrinkLineChart
            data={trendsChartData}
            drinkKeys={allDrinkKeys}
            drinks={allDrinks}
            isDark={isDark}
            height={220}
          />
        )}
      </div>

      {/* avg interval chart — only meaningful for daily granularity */}
      {trendsUseDaily && trendsAvgIntervalData.length > 0 && (
        <div className="bg-card border border-border rounded-3xl shadow-card p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
            <div>
              <p className="font-semibold text-foreground text-base tracking-[-0.01em]">
                Average Consumption Interval
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Average minutes between consecutive drink entries per
                day
              </p>
            </div>
          </div>
          <AvgConsumptionIntervalChart
            data={trendsAvgIntervalData}
            isDark={isDark}
          />
        </div>
      )}

      {/* breakdown table */}
      <div className="bg-card border border-border rounded-3xl shadow-card p-5 sm:p-6">
        <p className="font-semibold text-foreground text-base tracking-[-0.01em]">
          When you drink
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 mb-4">
          Total by hour of day for the selected range
        </p>
        <DrinkHourlyChart records={rangedRecords} isDark={isDark} />
      </div>

      <div className="bg-card border border-border rounded-3xl shadow-card overflow-hidden">
        <div className="px-5 sm:px-6 py-5 border-b border-border">
          <p className="font-semibold text-foreground text-base tracking-[-0.01em]">
            Beverage Breakdown
          </p>
        </div>
        <div className="divide-y divide-border">
          {rangedByType.map(({ dt, amount }) => {
            const share =
              rangedTotal > 0 ? (amount / rangedTotal) * 100 : 0;
            return (
              <div
                key={dt}
                className="px-5 sm:px-6 py-4 flex items-center gap-3 sm:gap-4"
              >
                <DrinkDot
                  type={dt}
                  isDark={isDark}
                  drinks={allDrinks}
                />
                <span className="text-sm font-medium text-foreground w-16 sm:w-20 truncate">
                  {allDrinks[dt]?.label ?? dt}
                </span>
                <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-700"
                    style={{
                      width: `${share}%`,
                      background: isDark
                        ? allDrinks[dt].colorDark
                        : allDrinks[dt].colorLight,
                    }}
                  />
                </div>
                <Num className="text-sm text-foreground font-medium w-20 text-right">
                  {amount >= 1000
                    ? `${(amount / 1000).toFixed(2)} L`
                    : `${amount} ml`}
                </Num>
                <Num className="text-xs text-muted-foreground w-8 text-right">
                  {Math.round(share)}%
                </Num>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
