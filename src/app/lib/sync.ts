import { APPS_SCRIPT_URL, GOOGLE_SHEET_ID } from "./config";
import { ensureUniqueRecordIds, mergeDefaults, parseTheme } from "./state";
import type { AppState, HydrationRecord, ThemeMode } from "./types";

// ─── Offline-first sync ──────────────────────────────────────────────────────
// The app always works from a copy saved in this browser. Every change is also
// queued as a small operation and sent to the Apps Script, which merges it into
// the Sheet under a lock. Two devices no longer overwrite each other.

export type SyncOp =
  | { op: "upsert"; record: HydrationRecord }
  | { op: "delete"; id: string }
  | { op: "settings"; patch: Partial<Omit<AppState, "records">> };

export type SyncStatus =
  | "idle"
  | "syncing"
  | "offline"
  | "unauthorized"
  | "outdated";

const CACHE_KEY = "hydraa:cache:v1";
const QUEUE_KEY = "hydraa:queue:v1";
const SYNC_KEY_STORAGE = "hydraa:sync-key";

export class SyncAuthError extends Error {}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("Could not save Hydraa data in this browser:", error);
  }
}

export function loadCache(): { state: AppState; theme: ThemeMode } | null {
  const cached = readJson<{ state?: unknown; theme?: unknown }>(CACHE_KEY);
  if (!cached?.state || typeof cached.state !== "object") return null;
  return { state: mergeDefaults(cached.state), theme: parseTheme(cached.theme) };
}

export function saveCache(state: AppState, theme: ThemeMode) {
  writeJson(CACHE_KEY, { state, theme, savedAt: Date.now() });
}

export function loadQueue(): SyncOp[] {
  const q = readJson<SyncOp[]>(QUEUE_KEY);
  return Array.isArray(q) ? q : [];
}

export function saveQueue(queue: SyncOp[]) {
  writeJson(QUEUE_KEY, queue);
}

export function getSyncKey(): string {
  try {
    const stored = localStorage.getItem(SYNC_KEY_STORAGE);
    if (stored) return stored;
  } catch {
    // ignore
  }
  return (import.meta.env?.VITE_HYDRAA_KEY as string | undefined) ?? "";
}

export function setSyncKey(key: string) {
  try {
    if (key) localStorage.setItem(SYNC_KEY_STORAGE, key);
    else localStorage.removeItem(SYNC_KEY_STORAGE);
  } catch {
    // ignore
  }
}

const SETTINGS_KEYS: (keyof Omit<AppState, "records">)[] = [
  "dailyGoal",
  "dailyGoals",
  "reminderInterval",
  "snoozeDurations",
  "reminderEnabled",
  "soundChoice",
  "soundVolume",
  "soundEnabled",
  "notificationQuickDrinkAmount",
  "notificationQuickSnoozeMinutes",
  "quietHoursEnabled",
  "quietHoursStart",
  "quietHoursEnd",
  "customDrinks",
  "amountPresets",
  "onboarded",
];

function same(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Works out the operations that turn `prev` into `next`. */
export function diffStates(prev: AppState, next: AppState): SyncOp[] {
  const ops: SyncOp[] = [];
  const prevById = new Map(prev.records.map((r) => [r.id, r]));
  const nextIds = new Set<string>();
  for (const r of next.records) {
    nextIds.add(r.id);
    const before = prevById.get(r.id);
    if (!before || !same(before, r)) ops.push({ op: "upsert", record: r });
  }
  for (const r of prev.records) {
    if (!nextIds.has(r.id)) ops.push({ op: "delete", id: r.id });
  }
  const patch: Partial<AppState> = {};
  for (const key of SETTINGS_KEYS) {
    if (!same(prev[key], next[key])) (patch as any)[key] = next[key];
  }
  if (Object.keys(patch).length) ops.push({ op: "settings", patch });
  return ops;
}

/** Applies operations locally, the same way the Apps Script does. */
export function applyOps(state: AppState, ops: SyncOp[]): AppState {
  let records = [...state.records];
  let next: AppState = { ...state };
  for (const op of ops) {
    if (op.op === "upsert") {
      const i = records.findIndex((r) => r.id === op.record.id);
      if (i >= 0) records[i] = op.record;
      else records.push(op.record);
    } else if (op.op === "delete") {
      records = records.filter((r) => r.id !== op.id);
    } else if (op.op === "settings") {
      next = { ...next, ...op.patch };
    }
  }
  records.sort((a, b) => b.timestamp - a.timestamp);
  return { ...next, records: ensureUniqueRecordIds(records) };
}

/** Shrinks a queue: later changes to the same record replace earlier ones. */
export function compactQueue(queue: SyncOp[]): SyncOp[] {
  const out: SyncOp[] = [];
  const lastRecordOp = new Map<string, number>();
  let settingsIndex = -1;
  for (const op of queue) {
    if (op.op === "settings") {
      if (settingsIndex >= 0) {
        const prev = out[settingsIndex] as Extract<SyncOp, { op: "settings" }>;
        out[settingsIndex] = {
          op: "settings",
          patch: { ...prev.patch, ...op.patch },
        };
      } else {
        settingsIndex = out.push(op) - 1;
      }
      continue;
    }
    const id = op.op === "upsert" ? op.record.id : op.id;
    const at = lastRecordOp.get(id);
    if (at !== undefined) out[at] = op;
    else lastRecordOp.set(id, out.push(op) - 1);
  }
  return out;
}

async function readJsonResponse(response: Response) {
  const text = await response.text();
  let payload: any = null;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error("Unexpected response from Google Sheet");
  }
  if (payload?.error === "unauthorized") {
    throw new SyncAuthError("Sync key was rejected");
  }
  if (!payload?.ok) {
    throw new Error(payload?.error || "Google Sheet request failed");
  }
  return payload;
}

export interface RemoteState {
  state: AppState;
  theme: ThemeMode;
  keyConfigured: boolean;
}

function toRemoteState(payload: any): RemoteState | null {
  if (!payload?.state || typeof payload.state !== "object") return null;
  return {
    state: mergeDefaults(payload.state),
    theme: parseTheme(payload.theme),
    keyConfigured: payload.keyConfigured !== false,
  };
}

export async function fetchRemoteState(): Promise<RemoteState | null> {
  const params = new URLSearchParams({
    action: "getState",
    key: getSyncKey(),
    _: String(Date.now()),
  });
  const response = await fetch(`${APPS_SCRIPT_URL}?${params}`, {
    cache: "no-store",
    mode: "cors",
    redirect: "follow",
    credentials: "omit",
  });
  if (!response.ok) throw new Error(`Load failed: ${response.status}`);
  return toRemoteState(await readJsonResponse(response));
}

/** Sends queued operations. Returns the merged state from the Sheet. */
export async function pushOps(
  ops: SyncOp[],
  theme: ThemeMode,
): Promise<RemoteState | null> {
  const payload = {
    action: "applyOps",
    sheetId: GOOGLE_SHEET_ID,
    key: getSyncKey(),
    ops,
    theme,
    sentAt: new Date().toISOString(),
  };
  // Form encoding keeps this a "simple" request, so no CORS preflight is needed.
  const body = new URLSearchParams({
    action: "applyOps",
    payload: JSON.stringify(payload),
  });
  const response = await fetch(APPS_SCRIPT_URL, {
    method: "POST",
    mode: "cors",
    redirect: "follow",
    credentials: "omit",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
    },
    body: body.toString(),
  });
  if (!response.ok) throw new Error(`Save failed: ${response.status}`);
  return toRemoteState(await readJsonResponse(response));
}

export async function fetchWorkbookXml(): Promise<string> {
  const params = new URLSearchParams({
    action: "getXml",
    key: getSyncKey(),
    _: String(Date.now()),
  });
  const response = await fetch(`${APPS_SCRIPT_URL}?${params}`, {
    cache: "no-store",
    mode: "cors",
    redirect: "follow",
    credentials: "omit",
  });
  if (!response.ok) throw new Error(`Export failed: ${response.status}`);
  const text = await response.text();
  if (text.trim().startsWith("{")) await readJsonResponse(new Response(text));
  return text;
}

export function newRecordId(timestamp: number): string {
  return `${timestamp}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Maps a failed request to what the user should see. */
export function classifySyncError(error: unknown): SyncStatus {
  if (error instanceof SyncAuthError) return "unauthorized";
  const message = String((error as any)?.message ?? error ?? "");
  // The old Apps Script answers new requests with this message.
  if (/no xml or state in payload|unknown action/i.test(message)) {
    return "outdated";
  }
  return "offline";
}

export function syncErrorMessage(status: SyncStatus): string {
  switch (status) {
    case "unauthorized":
      return "Google Sheet rejected the sync key. Check it in Settings > Data.";
    case "outdated":
      return "Changes are saved on this device. Redeploy the new save script to sync them.";
    case "offline":
      return "Can't reach Google Sheet. Changes are saved on this device and will sync later.";
    default:
      return "";
  }
}
