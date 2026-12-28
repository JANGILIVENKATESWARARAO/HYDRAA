import type { HydrationRecord } from "./types";

// ─── Chart helpers ────────────────────────────────────────────────────────────

export function buildDailyData(
  records: HydrationRecord[],
  drinkKeys: string[],
  days = 7,
) {
  const result: Record<string, any>[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const date = d.toLocaleDateString("en-CA");
    const label = d.toLocaleDateString("en-US", { weekday: "short" });
    const entry: Record<string, any> = { date, label };
    drinkKeys.forEach((dt) => (entry[dt] = 0));
    result.push(entry);
  }
  const byDate = Object.fromEntries(result.map((r) => [r.date, r]));
  records
    .filter((r) => r.type === "drink" && byDate[r.date])
    .forEach((r) => {
      if (typeof byDate[r.date][r.drinkType] !== "number") return;
      byDate[r.date][r.drinkType] += r.amount;
    });
  return result;
}

export function buildMonthlyData(
  records: HydrationRecord[],
  drinkKeys: string[],
  months = 6,
) {
  const result: Record<string, any>[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    });
    const entry: Record<string, any> = { key, label };
    drinkKeys.forEach((dt) => (entry[dt] = 0));
    result.push(entry);
  }
  const byMonth = Object.fromEntries(result.map((r) => [r.key, r]));
  records
    .filter((r) => r.type === "drink")
    .forEach((r) => {
      const k = r.date.slice(0, 7);
      if (!byMonth[k] || typeof byMonth[k][r.drinkType] !== "number") return;
      byMonth[k][r.drinkType] += r.amount;
    });
  return result;
}

export function getAverageConsumptionMinutesForRecords(records: HydrationRecord[]) {
  const drinks = records
    .filter((r) => r.type === "drink")
    .sort((a, b) => {
      const aTime = new Date(`${a.date}T${a.time}`).getTime();
      const bTime = new Date(`${b.date}T${b.time}`).getTime();
      return aTime - bTime;
    });

  if (drinks.length < 2) {
    return null;
  }

  let totalMinutes = 0;
  for (let i = 1; i < drinks.length; i++) {
    const previous = new Date(
      `${drinks[i - 1].date}T${drinks[i - 1].time}`,
    ).getTime();
    const current = new Date(`${drinks[i].date}T${drinks[i].time}`).getTime();
    totalMinutes += (current - previous) / 60000;
  }

  return Math.round(totalMinutes / (drinks.length - 1));
}

export function buildDailyAverageIntervalData(records: HydrationRecord[], days = 7) {
  const result: Array<{
    date: string;
    label: string;
    avgMinutes: number | null;
    drinksCount: number;
  }> = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const date = d.toLocaleDateString("en-CA");
    const dayRecords = records.filter(
      (r) => r.type === "drink" && r.date === date,
    );

    result.push({
      date,
      label: d.toLocaleDateString("en-US", { weekday: "short" }),
      avgMinutes: getAverageConsumptionMinutesForRecords(dayRecords),
      drinksCount: dayRecords.length,
    });
  }

  return result;
}

export function buildRangedDailyData(
  records: HydrationRecord[],
  drinkKeys: string[],
  start: string,
  end: string,
) {
  const result: Record<string, any>[] = [];
  const cur = new Date(start + "T12:00:00");
  const last = new Date(end + "T12:00:00");
  const spanDays = Math.round(
    (last.getTime() - cur.getTime()) / (1000 * 60 * 60 * 24),
  );
  // label format: weekday for ≤14 days, "MMM d" for larger spans
  const useLongLabel = spanDays > 14;

  while (cur <= last) {
    const date = cur.toLocaleDateString("en-CA");
    const label = useLongLabel
      ? cur.toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : cur.toLocaleDateString("en-US", { weekday: "short" });
    const entry: Record<string, any> = { date, label };
    drinkKeys.forEach((dt) => (entry[dt] = 0));
    result.push(entry);
    cur.setDate(cur.getDate() + 1);
  }

  const byDate = Object.fromEntries(result.map((r) => [r.date, r]));
  records
    .filter((r) => r.type === "drink" && byDate[r.date])
    .forEach((r) => {
      if (typeof byDate[r.date][r.drinkType] !== "number") return;
      byDate[r.date][r.drinkType] += r.amount;
    });

  return result;
}

export function buildRangedMonthlyData(
  records: HydrationRecord[],
  drinkKeys: string[],
  start: string,
  end: string,
) {
  const result: Record<string, any>[] = [];
  const s = new Date(start + "T12:00:00");
  const e = new Date(end + "T12:00:00");
  let year = s.getFullYear();
  let month = s.getMonth();

  while (
    year < e.getFullYear() ||
    (year === e.getFullYear() && month <= e.getMonth())
  ) {
    const key = `${year}-${String(month + 1).padStart(2, "0")}`;
    const label = new Date(year, month, 1).toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    });
    const entry: Record<string, any> = { key, label };
    drinkKeys.forEach((dt) => (entry[dt] = 0));
    result.push(entry);
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
  }

  const byMonth = Object.fromEntries(result.map((r) => [r.key, r]));
  records
    .filter((r) => r.type === "drink")
    .forEach((r) => {
      const k = r.date.slice(0, 7);
      if (!byMonth[k] || typeof byMonth[k][r.drinkType] !== "number") return;
      byMonth[k][r.drinkType] += r.amount;
    });

  return result;
}

export function buildRangedAverageIntervalData(
  records: HydrationRecord[],
  start: string,
  end: string,
) {
  const result: Array<{
    date: string;
    label: string;
    avgMinutes: number | null;
    drinksCount: number;
  }> = [];

  const cur = new Date(start + "T12:00:00");
  const last = new Date(end + "T12:00:00");
  const spanDays = Math.round(
    (last.getTime() - cur.getTime()) / (1000 * 60 * 60 * 24),
  );
  const useLongLabel = spanDays > 14;

  while (cur <= last) {
    const date = cur.toLocaleDateString("en-CA");
    const label = useLongLabel
      ? cur.toLocaleDateString("en-US", { month: "short", day: "numeric" })
      : cur.toLocaleDateString("en-US", { weekday: "short" });
    const dayRecords = records.filter(
      (r) => r.type === "drink" && r.date === date,
    );
    result.push({
      date,
      label,
      avgMinutes: getAverageConsumptionMinutesForRecords(dayRecords),
      drinksCount: dayRecords.length,
    });
    cur.setDate(cur.getDate() + 1);
  }

  return result;
}
