import { ChevronRight, Pencil, Trash2, ChevronDown, Droplet, Check } from "lucide-react";
import { DateRangeFilter } from "./DateRangeFilter";
import { DrinkDot, DrinkTypeIcon, Num } from "./primitives";
import type { DateRangePreset } from "../../lib/dateRange";
import { DRINKS } from "../../lib/drinks";
import { formatSnoozeMinutes } from "../../lib/format";
import type { DrinkConfig, HydrationRecord } from "../../lib/types";

export interface HistoryPageProps {
  allDrinkKeys: string[];
  allDrinks: Record<string, DrinkConfig>;
  dateRangeEnd: string;
  dateRangePreset: DateRangePreset;
  dateRangeStart: string;
  deletingId: string | null;
  expandedHistoryDates: Set<string>;
  handleDeleteRecord: (id: string) => void;
  handlePresetChange: (preset: DateRangePreset) => void;
  handleRangeEndChange: (value: string) => void;
  handleRangeStartChange: (value: string) => void;
  isDark: boolean;
  rangedRecords: HydrationRecord[];
  setDeletingId: (id: string | null) => void;
  setEditingRecord: (record: HydrationRecord | null) => void;
  setShowRecord: (open: boolean) => void;
  today: string;
  toggleHistoryDate: (date: string) => void;
  goalForDate: (date: string) => number;
}

export function HistoryPage({
  allDrinkKeys,
  allDrinks,
  dateRangeEnd,
  dateRangePreset,
  dateRangeStart,
  deletingId,
  expandedHistoryDates,
  handleDeleteRecord,
  handlePresetChange,
  handleRangeEndChange,
  handleRangeStartChange,
  isDark,
  rangedRecords,
  setDeletingId,
  setEditingRecord,
  setShowRecord,
  today,
  toggleHistoryDate,
  goalForDate,
}: HistoryPageProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-foreground text-2xl tracking-[-0.02em]">
              Drink History
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {rangedRecords.length} records in selected range
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {allDrinkKeys.map((dt) => {
              const cnt = rangedRecords.filter(
                (r) => r.type === "drink" && r.drinkType === dt,
              ).length;
              if (!cnt) return null;
              return (
                <span
                  key={dt}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground"
                >
                  <DrinkDot
                    type={dt}
                    isDark={isDark}
                    drinks={allDrinks}
                  />{" "}
                  {(allDrinks[dt]?.label ?? dt) + " ×" + cnt}
                </span>
              );
            })}
          </div>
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

      {rangedRecords.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-3xl p-12 text-center">
          <p className="text-muted-foreground text-sm">
            No records for this date range.
          </p>
        </div>
      ) : (
        (() => {
          const grouped: Record<string, HydrationRecord[]> = {};
          rangedRecords.forEach((r) => {
            if (!grouped[r.date]) grouped[r.date] = [];
            grouped[r.date].push(r);
          });
          return (
            <div className="space-y-3">
              {Object.entries(grouped).map(([date, recs]) => {
                const dayWater = recs
                  .filter(
                    (r) =>
                      r.type === "drink" && r.drinkType === "water",
                  )
                  .reduce((s, r) => s + r.amount, 0);
                const dayTotal = recs
                  .filter((r) => r.type === "drink")
                  .reduce((s, r) => s + r.amount, 0);
                const isExpanded = expandedHistoryDates.has(date);
                const dayGoal = goalForDate(date);
                const dayPct =
                  dayGoal > 0 ? Math.min((dayTotal / dayGoal) * 100, 100) : 0;
                const goalMet = dayGoal > 0 && dayTotal >= dayGoal;
                return (
                  <div
                    key={date}
                    className="bg-card border border-border rounded-3xl shadow-card overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleHistoryDate(date)}
                      className="w-full px-4 sm:px-5 py-4 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-2 md:gap-4 text-left hover:bg-muted/60 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="w-4 h-4 shrink-0 text-muted-foreground" />
                        )}

                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-foreground">
                            {new Date(
                              date + "T12:00:00",
                            ).toLocaleDateString("en-US", {
                              weekday: "long",
                              month: "short",
                              day: "numeric",
                            })}

                            {date === today && (
                              <span className="ml-2 px-2 py-0.5 rounded-full bg-primary/12 text-[11px] text-primary font-semibold align-middle">
                                Today
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 pl-7 md:pl-0 md:items-end md:min-w-[240px]">
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <Num className="font-semibold text-foreground">
                            {dayTotal} / {dayGoal} ml
                          </Num>
                          <span className="inline-flex items-center gap-1">
                            <Droplet className="w-3.5 h-3.5 text-primary" />
                            <Num>{dayWater} ml water</Num>
                          </span>
                          <span>
                            {recs.filter((r) => r.type === "drink").length}{" "}
                            drinks
                          </span>
                          {goalMet && (
                            <span className="inline-flex items-center gap-1 text-primary font-semibold">
                              <Check className="w-3.5 h-3.5" /> Goal met
                            </span>
                          )}
                        </div>
                        <div
                          className="h-1.5 w-full md:w-60 rounded-full bg-muted overflow-hidden"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(dayPct)}
                          aria-label="Share of daily goal"
                        >
                          <div
                            className={[
                              "h-full rounded-full transition-[width] duration-700",
                              goalMet ? "bg-primary" : "bg-primary/55",
                            ].join(" ")}
                            style={{ width: `${dayPct}%` }}
                          />
                        </div>
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="divide-y divide-border">
                        {recs.map((r) => {
                          if (r.type === "drink") {
                            const d =
                              allDrinks[r.drinkType] ?? DRINKS.water;
                            const isDeleting = deletingId === r.id;
                            return (
                              <div key={r.id}>
                                <div className="flex items-center gap-3 px-4 sm:px-5 py-3 group hover:bg-muted/50 transition-colors">
                                  <span
                                    className="grid place-items-center w-8 h-8 rounded-full shrink-0"
                                    style={{
                                      background:
                                        (isDark
                                          ? d.colorDark
                                          : d.colorLight) + "1f",
                                      color: isDark
                                        ? d.colorDark
                                        : d.colorLight,
                                    }}
                                  >
                                    <DrinkTypeIcon
                                      iconName={d.iconName}
                                      className="w-4 h-4"
                                    />
                                  </span>
                                  <div className="flex-1 flex items-center gap-2 min-w-0">
                                    <span className="text-sm font-medium text-foreground">
                                      {d.label}
                                    </span>
                                    {r.source === "manual" && (
                                      <span className="text-[11px] font-medium text-muted-foreground bg-muted rounded-full px-2 py-0.5 shrink-0">
                                        manual
                                      </span>
                                    )}
                                  </div>
                                  <Num
                                    className="text-sm font-semibold shrink-0"
                                    style={{
                                      color: isDark
                                        ? d.colorDark
                                        : d.colorLight,
                                    }}
                                  >
                                    +{r.amount} ml
                                  </Num>
                                  <Num className="text-xs text-muted-foreground w-10 text-right shrink-0 hidden sm:block">
                                    {r.time.slice(0, 5)}
                                  </Num>
                                  <div className="flex items-center gap-1 opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                                    <button
                                      onClick={() => {
                                        setEditingRecord(r);
                                        setShowRecord(true);
                                      }}
                                      title="Edit record"
                                      className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() =>
                                        setDeletingId(r.id)
                                      }
                                      title="Delete record"
                                      className="p-2 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                {isDeleting && (
                                  <div className="mx-4 sm:mx-5 mb-3 px-3.5 py-2.5 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-between gap-3 hydraa-rise">
                                    <p className="text-xs text-foreground">
                                      Delete this record permanently?
                                    </p>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        onClick={() =>
                                          handleDeleteRecord(r.id)
                                        }
                                        className="px-3.5 py-1.5 rounded-full bg-destructive text-destructive-foreground text-xs font-semibold hover:brightness-110"
                                      >
                                        Delete
                                      </button>
                                      <button
                                        onClick={() =>
                                          setDeletingId(null)
                                        }
                                        className="px-3.5 py-1.5 rounded-full border border-border bg-card text-xs font-medium text-foreground hover:bg-muted transition-colors"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          }
                          const label =
                            r.type === "snooze"
                              ? `Snoozed${r.snoozeDuration ? ` ${formatSnoozeMinutes(Number(r.snoozeDuration))}` : ""}`
                              : "Skipped";
                          return (
                            <div
                              key={r.id}
                              className="flex items-center gap-3 px-4 sm:px-5 py-2.5"
                            >
                              <span className="w-8 shrink-0 flex justify-center">
                                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50" />
                              </span>
                              <span className="text-sm text-muted-foreground flex-1">
                                {label}
                              </span>
                              <Num className="text-xs text-muted-foreground">
                                {r.time.slice(0, 5)}
                              </Num>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()
      )}
    </div>
  );
}
