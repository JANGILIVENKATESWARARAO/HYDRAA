import type { AppState } from "../../lib/types";

const WEEKS = 12;
const DAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", "Sun"];

function toISO(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Last 12 weeks, one square per day, shaded by how much of the goal was reached. */
export function GoalCalendar({
  state,
  goalForDate,
}: {
  state: AppState;
  goalForDate: (date: string) => number;
}) {
  const totals = new Map<string, number>();
  for (const r of state.records) {
    if (r.type !== "drink") continue;
    totals.set(r.date, (totals.get(r.date) ?? 0) + r.amount);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayIso = toISO(today);
  // Start on the Monday WEEKS-1 weeks before this week's Monday.
  const mondayOffset = (today.getDay() + 6) % 7;
  const start = new Date(today);
  start.setDate(today.getDate() - mondayOffset - (WEEKS - 1) * 7);

  type Day = { iso: string; future: boolean; pct: number; total: number; goal: number };
  const weeks: Day[][] = [];
  let met = 0;
  for (let w = 0; w < WEEKS; w++) {
    const col: Day[] = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(start);
      day.setDate(start.getDate() + w * 7 + d);
      const iso = toISO(day);
      const future = iso > todayIso;
      const total = totals.get(iso) ?? 0;
      const goal = goalForDate(iso);
      const pct = goal > 0 ? total / goal : 0;
      if (!future && pct >= 1) met++;
      col.push({ iso, future, pct, total, goal });
    }
    weeks.push(col);
  }

  const shade = (pct: number, future: boolean) => {
    if (future) return "bg-transparent";
    if (pct <= 0) return "bg-muted";
    if (pct < 0.5) return "bg-primary/25";
    if (pct < 1) return "bg-primary/55";
    return "bg-primary";
  };

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <div className="grid grid-rows-7 gap-1 shrink-0 pr-1">
          {DAY_LABELS.map((label, i) => (
            <span key={i} className="h-3.5 sm:h-4 text-[10px] leading-none text-muted-foreground flex items-center">
              {label}
            </span>
          ))}
        </div>
        {weeks.map((col, w) => (
          <div key={w} className="grid grid-rows-7 gap-1 shrink-0">
            {col.map((day) => (
              <span
                key={day.iso}
                title={day.future ? "" : `${day.iso}: ${day.total} / ${day.goal} ml`}
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[4px] ${shade(day.pct, day.future)} ${day.iso === todayIso ? "ring-2 ring-ring/60 ring-offset-1 ring-offset-card" : ""}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Goal met on <span className="font-semibold text-foreground tabular-nums">{met}</span> of the last {WEEKS * 7} days
        </span>
        <span className="flex items-center gap-1.5">
          Less
          <span className="w-3 h-3 rounded-[3px] bg-muted" />
          <span className="w-3 h-3 rounded-[3px] bg-primary/25" />
          <span className="w-3 h-3 rounded-[3px] bg-primary/55" />
          <span className="w-3 h-3 rounded-[3px] bg-primary" />
          Goal met
        </span>
      </div>
    </div>
  );
}
