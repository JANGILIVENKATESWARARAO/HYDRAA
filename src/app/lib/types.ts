import type { DrinkIconName } from "./drinks";

// ─── Types & Constants ────────────────────────────────────────────────────────

export type DrinkType = string;
export type ThemeMode = "light" | "dark";
export type TabKey = "dashboard" | "history" | "trends" | "settings";

export type DrinkConfig = {
  label: string;
  iconName: DrinkIconName;
  colorLight: string;
  colorDark: string;
};

// ─── Data types ───────────────────────────────────────────────────────────────

export interface HydrationRecord {
  id: string;
  date: string;
  time: string;
  timestamp: number;
  amount: number;
  drinkType: DrinkType;
  type: "drink" | "snooze" | "skip";
  source: "manual" | "reminder";
  snoozeDuration?: number;
  dailyWaterTotal: number;
}

/** A drink the user added in Settings. `id` is the stored drinkType key. */
export interface CustomDrink extends DrinkConfig {
  id: string;
}
export interface DailyGoalRecord {
  date: string;
  goal: number;
}

export interface AppState {
  records: HydrationRecord[];
  dailyGoal: number;
  dailyGoals: DailyGoalRecord[];
  reminderInterval: number;
  snoozeDurations: number[];
  reminderEnabled: boolean;
  soundChoice: string;
  soundVolume: number;
  soundEnabled: boolean;
  notificationQuickDrinkAmount: number;
  notificationQuickSnoozeMinutes: number;
  /** No reminders between start and end (24h "HH:mm", may cross midnight). */
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  customDrinks: CustomDrink[];
  /** Amount buttons shown when recording a drink. */
  amountPresets: number[];
  /** First-run setup finished. */
  onboarded: boolean;
}
