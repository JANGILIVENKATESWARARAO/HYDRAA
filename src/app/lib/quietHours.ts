import type { AppState } from "./types";

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function normalizeHHMM(value: unknown, fallback: string): string {
  const mins = toMinutes(String(value ?? ""));
  if (mins === null) return fallback;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

type QuietSettings = Pick<
  AppState,
  "quietHoursEnabled" | "quietHoursStart" | "quietHoursEnd"
>;

/** True when `at` falls inside the quiet window. Handles windows that cross midnight. */
export function isInQuietHours(s: QuietSettings, at = new Date()): boolean {
  if (!s.quietHoursEnabled) return false;
  const start = toMinutes(s.quietHoursStart);
  const end = toMinutes(s.quietHoursEnd);
  if (start === null || end === null || start === end) return false;
  const now = at.getHours() * 60 + at.getMinutes();
  return start < end ? now >= start && now < end : now >= start || now < end;
}

/** Milliseconds from `at` until the quiet window ends (0 when not quiet). */
export function msUntilQuietEnd(s: QuietSettings, at = new Date()): number {
  if (!isInQuietHours(s, at)) return 0;
  const end = toMinutes(s.quietHoursEnd) ?? 0;
  const target = new Date(at);
  target.setHours(Math.floor(end / 60), end % 60, 0, 0);
  if (target.getTime() <= at.getTime()) target.setDate(target.getDate() + 1);
  return target.getTime() - at.getTime();
}
