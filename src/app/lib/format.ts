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
