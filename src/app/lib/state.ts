import { DEFAULT_AMOUNT_PRESETS, DRINK_ICON_COMPONENTS, type DrinkIconName, normalizeAmountPresets } from "./drinks";
import { DEFAULT_NOTIFICATION_DRINK_AMOUNT, DEFAULT_NOTIFICATION_SNOOZE_MINUTES, normalizeNotificationQuickDrinkAmount, normalizeNotificationQuickSnoozeMinutes } from "./notifications";
import { normalizeHHMM } from "./quietHours";
import { SOUND_OPTION_IDS, getDefaultSoundChoice } from "./sound";
import type { AppState, CustomDrink, HydrationRecord, ThemeMode } from "./types";

// ─── Storage ──────────────────────────────────────────────────────────────────

export function normalizeSoundChoice(value: unknown): string {
  return typeof value === "string" && SOUND_OPTION_IDS.has(value)
    ? value
    : getDefaultSoundChoice();
}

/**
 * The goal for a date is the latest goal set on or before that date,
 * so a new goal carries forward until you change it again.
 */
export function getGoalForDate(state: AppState, date: string): number {
  let best: { date: string; goal: number } | undefined;
  for (const g of state.dailyGoals ?? []) {
    if (!g?.date || !(g.goal > 0) || g.date > date) continue;
    if (!best || g.date > best.date) best = g;
  }
  return best?.goal ?? state.dailyGoal;
}

export function getDefaultState(): AppState {
  return {
    records: [],
    dailyGoal: 2500,
    dailyGoals: [],
    reminderInterval: 30,
    snoozeDurations: [5, 10, 15, 30],
    reminderEnabled: true,
    soundChoice: getDefaultSoundChoice(),
    soundVolume: 0.7,
    soundEnabled: true,
    notificationQuickDrinkAmount: DEFAULT_NOTIFICATION_DRINK_AMOUNT,
    notificationQuickSnoozeMinutes: DEFAULT_NOTIFICATION_SNOOZE_MINUTES,
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "07:00",
    customDrinks: [],
    amountPresets: [...DEFAULT_AMOUNT_PRESETS],
    onboarded: false,
  };
}

export function mergeDefaults(partial: any): AppState {
  return normalizeSettings({ ...getDefaultState(), ...(partial ?? {}) });
}

function parseCustomDrinks(value: unknown): CustomDrink[] {
  let list: unknown = value;
  if (typeof value === "string") {
    try {
      list = JSON.parse(value);
    } catch {
      list = [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((d: any) => d && typeof d.id === "string" && d.id && d.label)
    .map((d: any) => ({
      id: String(d.id),
      label: String(d.label).slice(0, 24),
      iconName: normalizeDrinkIconName(d.iconName),
      colorLight: typeof d.colorLight === "string" ? d.colorLight : "#475569",
      colorDark: typeof d.colorDark === "string" ? d.colorDark : "#cbd5e1",
    }));
}

/** Cleans the settings added in v2 so old saved data still loads. */
export function normalizeSettings(state: AppState): AppState {
  const parseBool = (v: unknown, fallback: boolean) =>
    v === true || v === "true" ? true : v === false || v === "false" ? false : fallback;
  return {
    ...state,
    quietHoursEnabled: parseBool(state.quietHoursEnabled, false),
    quietHoursStart: normalizeHHMM(state.quietHoursStart, "22:00"),
    quietHoursEnd: normalizeHHMM(state.quietHoursEnd, "07:00"),
    customDrinks: parseCustomDrinks(state.customDrinks),
    amountPresets: normalizeAmountPresets(state.amountPresets),
    onboarded: parseBool(state.onboarded, false),
    notificationQuickDrinkAmount: normalizeNotificationQuickDrinkAmount(
      state.notificationQuickDrinkAmount,
    ),
    notificationQuickSnoozeMinutes: normalizeNotificationQuickSnoozeMinutes(
      state.notificationQuickSnoozeMinutes,
    ),
  };
}

export function iconNameFromLegacyEmoji(value: unknown): DrinkIconName | null {
  if (typeof value !== "string") return null;
  const emoji = value.trim();
  if (emoji === "💧") return "droplet";
  if (emoji === "☕") return "caffeine";
  if (emoji === "🍵") return "caffeine";
  if (emoji === "🥤") return "cup-soda";
  if (emoji === "🧃") return "citrus";
  return null;
}

export function normalizeDrinkIconName(value: unknown): DrinkIconName {
  if (typeof value === "string" && value in DRINK_ICON_COMPONENTS) {
    return value as DrinkIconName;
  }
  return iconNameFromLegacyEmoji(value) ?? "cup-soda";
}

export function normalizeDate(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";

  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("en-CA");
  }

  const fallback = new Date(`1970-01-01T${trimmed}`);
  if (!isNaN(fallback.getTime())) {
    return fallback.toLocaleDateString("en-CA");
  }

  return trimmed;
}

export function normalizeTime(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";

  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    return parsed.toTimeString().slice(0, 8);
  }

  const fallback = new Date(`1970-01-01T${trimmed}`);
  if (!isNaN(fallback.getTime())) {
    return fallback.toTimeString().slice(0, 8);
  }

  return trimmed;
}

export function ensureUniqueRecordIds(records: HydrationRecord[]): HydrationRecord[] {
  const seen = new Map<string, number>();

  return records.map((record) => {
    const baseId = String(record.id || record.timestamp);
    const count = seen.get(baseId) ?? 0;
    seen.set(baseId, count + 1);

    const nextId = count === 0 ? baseId : `${baseId}-${count + 1}`;
    if (nextId === record.id) return record;

    return {
      ...record,
      id: nextId,
    };
  });
}

export function normalizeSheetState(state: any): AppState {
  const normalized = mergeDefaults(state);
  normalized.soundChoice = normalizeSoundChoice(normalized.soundChoice);
  normalized.soundVolume = Math.max(
    0,
    Math.min(1, Number(normalized.soundVolume) || 0.7),
  );
  normalized.notificationQuickDrinkAmount =
    normalizeNotificationQuickDrinkAmount(
      normalized.notificationQuickDrinkAmount,
    );
  normalized.notificationQuickSnoozeMinutes =
    normalizeNotificationQuickSnoozeMinutes(
      normalized.notificationQuickSnoozeMinutes,
    );

  normalized.records = Array.isArray(state?.records)
    ? ensureUniqueRecordIds(
        state.records
          .map((record: any, index: number) => {
            const date = normalizeDate(record?.date);
            const time = normalizeTime(record?.time);
            const timestamp = Number(record?.timestamp) || Date.now() + index;

            return {
              ...record,
              id: record?.id ? String(record.id) : String(timestamp),
              date: date || normalizeDate(new Date(timestamp).toString()),
              time: time || normalizeTime(new Date(timestamp).toTimeString()),
              timestamp,
              amount: Number(record?.amount) || 0,
              drinkType:
                typeof record?.drinkType === "string" && record.drinkType
                  ? record.drinkType.trim()
                  : "water",
              type:
                record?.type === "snooze" || record?.type === "skip"
                  ? record.type
                  : "drink",
              source: record?.source === "reminder" ? "reminder" : "manual",
              snoozeDuration: Number(record?.snoozeDuration) || undefined,
              dailyWaterTotal: Number(record?.dailyWaterTotal) || 0,
            };
          })
          .sort((a, b) => b.timestamp - a.timestamp),
      )
    : [];

  normalized.dailyGoals = Array.isArray(state?.dailyGoals)
    ? state.dailyGoals.map((goal: any) => ({
        date: normalizeDate(goal?.date),
        goal: Number(goal?.goal) || 0,
      }))
    : [];

  return normalized;
}

export function parseTheme(theme: unknown): ThemeMode {
  return theme === "light" || theme === "dark" ? theme : "dark";
}
