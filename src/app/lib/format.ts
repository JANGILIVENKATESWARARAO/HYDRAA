// ─── Helpers ──────────────────────────────────────────────────────────────────

export function todayStr() {
  return new Date().toLocaleDateString("en-CA");
}
export function toLocalISO(ts: number) {
  const d = new Date(ts),
    p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function extractParts(ts: number) {
  const d = new Date(ts);
  return {
    date: d.toLocaleDateString("en-CA"),
    time: d.toTimeString().slice(0, 8),
  };
}
export function formatAgo(ms: number) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60),
    rm = m % 60;
  return rm ? `${h}h ${rm}m` : `${h}h ago`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function formatMinutesAsDuration(minutes: number | null) {
  if (minutes === null || !Number.isFinite(minutes)) return "--";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h <= 0) return `${m}m`;
  return `${h}h ${m}m`;
}

/** Y-axis label: "750 ml" or "2.5 L". */
export function formatMlTick(value: number): string {
  if (!Number.isFinite(value)) return "";
  if (Math.abs(value) >= 1000) {
    const litres = value / 1000;
    // 2250 -> "2.25 L", 2500 -> "2.5 L", 3000 -> "3 L"
    return `${Number(litres.toFixed(2))} L`;
  }
  return `${Math.round(value)} ml`;
}

/** Rounds an axis maximum up to a tidy step (100, 250 or 500 ml). */
export function niceCeil(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 100;
  const step = value <= 500 ? 100 : value <= 2000 ? 250 : 500;
  return Math.ceil(value / step) * step;
}

/** Friendly greeting for the header. */
export function greetingForHour(hour: number): string {
  if (hour < 5) return "Late night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** "10 min", "1.5 min" — no trailing zeros. */
export function formatSnoozeMinutes(minutes: number): string {
  const rounded = Math.round(minutes * 10) / 10;
  return `${rounded} min`;
}
