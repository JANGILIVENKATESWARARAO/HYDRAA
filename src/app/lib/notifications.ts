export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  const result = await Notification.requestPermission();
  return result === "granted";
}

export function getNotificationIconUrl() {
  return `${window.location.origin}/icons/icon-192.png`;
}

export const DEFAULT_NOTIFICATION_DRINK_AMOUNT = 100;
export const DEFAULT_NOTIFICATION_SNOOZE_MINUTES = 10;

export function normalizeNotificationQuickDrinkAmount(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) {
    return DEFAULT_NOTIFICATION_DRINK_AMOUNT;
  }
  return Math.min(n, 2000);
}

export function normalizeNotificationQuickSnoozeMinutes(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) {
    return DEFAULT_NOTIFICATION_SNOOZE_MINUTES;
  }
  return Math.min(n, 240);
}

/** Notification action button (not in every TypeScript DOM lib). */
type NotificationAction = { action: string; title: string; icon?: string };

export type ReminderNotificationAction =
  | "hydraa-open-reminder"
  | "hydraa-skip"
  | `hydraa-drink-${number}`
  | `hydraa-snooze-${number}`;

export const REMINDER_NOTIFICATION_EVENT = "hydraa:notification-action";

export function getReminderNotificationActions(
  drinkAmount: number,
  snoozeMinutes: number,
): NotificationAction[] {
  return [
    {
      action: `hydraa-drink-${drinkAmount}`,
      title: `Drink ${drinkAmount} ml`,
    },
    {
      action: `hydraa-snooze-${snoozeMinutes}`,
      title: `Snooze ${snoozeMinutes}m`,
    },
    { action: "hydraa-skip", title: "Skip" },
  ];
}

export async function sendOsNotification({
  title,
  body,
  tagPrefix,
  allowReminderActions = false,
  reminderActionSettings,
}: {
  title: string;
  body: string;
  tagPrefix: string;
  allowReminderActions?: boolean;
  reminderActionSettings?: {
    drinkAmount: number;
    snoozeMinutes: number;
  };
}) {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return;
  }

  const notificationId = `${tagPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const icon = getNotificationIconUrl();
  const drinkAmount = normalizeNotificationQuickDrinkAmount(
    reminderActionSettings?.drinkAmount,
  );
  const snoozeMinutes = normalizeNotificationQuickSnoozeMinutes(
    reminderActionSettings?.snoozeMinutes,
  );

  // 1) Preferred path for browsers that support SW notifications.
  try {
    if ("serviceWorker" in navigator && window.isSecureContext) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration?.showNotification) {
        await registration.showNotification(title, {
          body,
          icon,
          tag: notificationId,
          requireInteraction: true,
          renotify: true,
          // Ask the OS to play its notification sound (and vibrate on phones).
          silent: false,
          vibrate: [200, 100, 200],
          data: {
            kind: "hydraa-reminder",
            action: "hydraa-open-reminder",
          },
          actions: allowReminderActions
            ? getReminderNotificationActions(drinkAmount, snoozeMinutes)
            : [],
        } as NotificationOptions);
        return;
      }
    }
  } catch {
    // Fall through to standard Notification API.
  }

  // 2) Broad fallback for browsers that support window notifications.
  try {
    const notification = new Notification(title, {
      body,
      icon,
      tag: notificationId,
      requireInteraction: true,
      silent: false,
    } as NotificationOptions);

    notification.onclick = () => {
      window.focus();
      window.dispatchEvent(
        new CustomEvent(REMINDER_NOTIFICATION_EVENT, {
          detail: {
            action: "hydraa-open-reminder" as ReminderNotificationAction,
          },
        }),
      );
      notification.close();
    };

    // Prevent an endless pile-up while still allowing repeated alerts.
    setTimeout(() => notification.close(), 15000);
  } catch {
    // No further fallback available at runtime.
  }
}

export async function fireNativeNotification(
  todayWater: number,
  goal: number,
  reminderActionSettings: {
    drinkAmount: number;
    snoozeMinutes: number;
  },
) {
  const pct = goal > 0 ? Math.round((todayWater / goal) * 100) : 0;
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  const title = "Time to drink";
  const body =
    todayWater > 0
      ? `${todayWater} / ${goal} ml today (${pct}%) · ${timeStr}`
      : `Goal: ${goal} ml · Start hydrating! · ${timeStr}`;

  await sendOsNotification({
    title,
    body,
    tagPrefix: "hydraa-reminder",
    allowReminderActions: true,
    reminderActionSettings,
  });
}
