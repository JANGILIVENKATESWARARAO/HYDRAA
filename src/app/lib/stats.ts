import { getGoalForDate } from "./state";
import type { AppState } from "./types";

function dayKey(d: Date) {
  return d.toLocaleDateString("en-CA");
}

function totalsByDate(state: AppState): Map<string, number> {
  const totals = new Map<string, number>();
  for (const r of state.records) {
    if (r.type !== "drink") continue;
    totals.set(r.date, (totals.get(r.date) ?? 0) + r.amount);
  }
  return totals;
}

function metGoal(state: AppState, totals: Map<string, number>, date: string) {
  const goal = getGoalForDate(state, date);
  return goal > 0 && (totals.get(date) ?? 0) >= goal;
}

/**
 * Days in a row the goal was met (all drinks count).
 * Today only breaks the streak once it is over, so an unfinished today is skipped.
 */
export function getCurrentStreak(state: AppState, now = new Date()): number {
  const totals = totalsByDate(state);
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  if (!metGoal(state, totals, dayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (metGoal(state, totals, dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getBestStreak(state: AppState): number {
  const totals = totalsByDate(state);
  const dates = Array.from(totals.keys()).sort();
  if (!dates.length) return 0;
  let best = 0;
  let run = 0;
  const cursor = new Date(dates[0] + "T12:00:00");
  const last = new Date(dates[dates.length - 1] + "T12:00:00");
  while (cursor <= last) {
    if (metGoal(state, totals, dayKey(cursor))) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return best;
}
