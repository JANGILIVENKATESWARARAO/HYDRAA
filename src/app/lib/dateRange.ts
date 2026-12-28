import type { HydrationRecord } from "./types";

// ─── Date Range Filter ────────────────────────────────────────────────────────

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "wtd"
  | "mtd"
  | "qtd"
  | "htd"
  | "ytd"
  | "all";
// | "custom";

export const DATE_RANGE_PRESETS: { key: DateRangePreset; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "wtd", label: "WTD" },
  { key: "mtd", label: "MTD" },
  { key: "qtd", label: "QTD" },
  { key: "htd", label: "HTD" },
  { key: "ytd", label: "YTD" },
  { key: "all", label: "All time" },
  // { key: "custom", label: "Custom" },
];

export function computePresetRange(
  preset: DateRangePreset,
  records: HydrationRecord[],
): { start: string; end: string } {
  const now = new Date();
  const tod = now.toLocaleDateString("en-CA");

  if (preset === "today") return { start: tod, end: tod };

  if (preset === "yesterday") {
    const d = new Date(now);
    d.setDate(d.getDate() - 1);
    const s = d.toLocaleDateString("en-CA");
    return { start: s, end: s };
  }

  if (preset === "wtd") {
    const d = new Date(now);
    const day = d.getDay();
    d.setDate(d.getDate() - (day === 0 ? 6 : day - 1)); // back to Monday
    return { start: d.toLocaleDateString("en-CA"), end: tod };
  }

  if (preset === "mtd") {
    const d = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: d.toLocaleDateString("en-CA"), end: tod };
  }

  if (preset === "qtd") {
    const q = Math.floor(now.getMonth() / 3);
    const d = new Date(now.getFullYear(), q * 3, 1);
    return { start: d.toLocaleDateString("en-CA"), end: tod };
  }

  if (preset === "htd") {
    const h = now.getMonth() < 6 ? 0 : 6;
    const d = new Date(now.getFullYear(), h, 1);
    return { start: d.toLocaleDateString("en-CA"), end: tod };
  }

  if (preset === "ytd") {
    const d = new Date(now.getFullYear(), 0, 1);
    return { start: d.toLocaleDateString("en-CA"), end: tod };
  }

  if (preset === "all") {
    const drinks = records.filter((r) => r.type === "drink");
    if (!drinks.length) return { start: tod, end: tod };
    const minTs = Math.min(...drinks.map((r) => r.timestamp));
    return { start: new Date(minTs).toLocaleDateString("en-CA"), end: tod };
  }

  // custom — caller manages dates
  return { start: tod, end: tod };
}
