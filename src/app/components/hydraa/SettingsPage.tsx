import { useState, useEffect } from "react";
import { Bell, Volume2, VolumeX, Trash2 } from "lucide-react";
import { DrinkTypeIcon, Num } from "./primitives";
import { CUSTOM_DRINK_COLORS, DRINKS, DRINK_ICON_COMPONENTS, type DrinkIconName, normalizeAmountPresets, slugifyDrinkId } from "../../lib/drinks";
import { todayStr } from "../../lib/format";
import { normalizeNotificationQuickDrinkAmount, normalizeNotificationQuickSnoozeMinutes, requestNotificationPermission, sendOsNotification } from "../../lib/notifications";
import { normalizeHHMM } from "../../lib/quietHours";
import { SOUND_OPTIONS, playTestSound } from "../../lib/sound";
import { getGoalForDate, normalizeSoundChoice } from "../../lib/state";
import { type SyncStatus, getSyncKey } from "../../lib/sync";
import type { AppState, CustomDrink, DrinkConfig } from "../../lib/types";

export function SettingsPage({
  state,
  onSave,
  onTestReminder,
  isSaving,
  drinks,
  syncStatus,
  keyConfigured,
  pendingCount,
  onSyncKeyChange,
  onSyncNow,
  onExportJson,
  onImportJson,
}: {
  state: AppState;
  onSave: (p: Partial<AppState>) => Promise<boolean>;
  onTestReminder: () => void;
  isSaving: boolean;
  drinks: Record<string, DrinkConfig>;
  syncStatus: SyncStatus;
  keyConfigured: boolean;
  pendingCount: number;
  onSyncKeyChange: (key: string) => void;
  onSyncNow: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}) {
  const today = todayStr();
  const [goal, setGoal] = useState(getGoalForDate(state, today));
  const [interval, setIntervalVal] = useState(state.reminderInterval);
  const [snoozes, setSnoozes] = useState(state.snoozeDurations.join(", "));
  const [enabled, setEnabled] = useState(state.reminderEnabled);
  const [soundChoice, setSoundChoice] = useState(
    normalizeSoundChoice(state.soundChoice),
  );
  const [soundVolume, setSoundVolume] = useState(state.soundVolume ?? 0.7);
  const [soundEnabled, setSoundEnabled] = useState(state.soundEnabled ?? true);
  const [activeSettingsTab, setActiveSettingsTab] = useState<SettingsTab>(
    "hydration",
  );
  const [quietEnabled, setQuietEnabled] = useState(state.quietHoursEnabled);
  const [quietStart, setQuietStart] = useState(state.quietHoursStart);
  const [quietEnd, setQuietEnd] = useState(state.quietHoursEnd);
  const [amountsText, setAmountsText] = useState(
    state.amountPresets.join(", "),
  );
  const [customDrinks, setCustomDrinks] = useState<CustomDrink[]>(
    state.customDrinks,
  );
  const [newDrinkLabel, setNewDrinkLabel] = useState("");
  const [newDrinkIcon, setNewDrinkIcon] = useState<DrinkIconName>("cup-soda");
  const [newDrinkColor, setNewDrinkColor] = useState(0);
  const [syncKeyInput, setSyncKeyInput] = useState(() => getSyncKey());
  const [showKey, setShowKey] = useState(false);
  const usedDrinkTypes = new Set(state.records.map((r) => r.drinkType));

  function addCustomDrink() {
    const label = newDrinkLabel.trim();
    if (!label) return;
    const taken = [...Object.keys(DRINKS), ...customDrinks.map((d) => d.id)];
    const color = CUSTOM_DRINK_COLORS[newDrinkColor] ?? CUSTOM_DRINK_COLORS[0];
    setCustomDrinks((list) => [
      ...list,
      {
        id: slugifyDrinkId(label, taken),
        label: label.slice(0, 24),
        iconName: newDrinkIcon,
        colorLight: color.light,
        colorDark: color.dark,
      },
    ]);
    setNewDrinkLabel("");
    setNewDrinkColor((i) => (i + 1) % CUSTOM_DRINK_COLORS.length);
  }
  const [notificationQuickDrinkAmount, setNotificationQuickDrinkAmount] =
    useState(state.notificationQuickDrinkAmount);
  const [notificationQuickSnoozeMinutes, setNotificationQuickSnoozeMinutes] =
    useState(state.notificationQuickSnoozeMinutes);
  const [saved, setSaved] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(
    "Notification" in window ? Notification.permission : "denied",
  );
  const browserUserAgent =
    typeof navigator !== "undefined" ? navigator.userAgent.toLowerCase() : "";
  const isEdgeBrowser = browserUserAgent.includes("edg/");
  const notificationApiAvailable = "Notification" in window;
  const serviceWorkerNotificationAvailable =
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    window.isSecureContext;

  useEffect(() => {
    setGoal(getGoalForDate(state, today));
  }, [state.dailyGoals, state.dailyGoal, today]);

  async function save() {
    if (isSaving) return;
    const parsed = snoozes
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n) && n > 0);
    const ok = await onSave({
      dailyGoal: goal,
      reminderInterval: interval,
      snoozeDurations: parsed.length ? parsed : state.snoozeDurations,
      reminderEnabled: enabled,
      soundChoice,
      soundVolume,
      soundEnabled,
      notificationQuickDrinkAmount: normalizeNotificationQuickDrinkAmount(
        notificationQuickDrinkAmount,
      ),
      notificationQuickSnoozeMinutes: normalizeNotificationQuickSnoozeMinutes(
        notificationQuickSnoozeMinutes,
      ),
      quietHoursEnabled: quietEnabled,
      quietHoursStart: normalizeHHMM(quietStart, state.quietHoursStart),
      quietHoursEnd: normalizeHHMM(quietEnd, state.quietHoursEnd),
      amountPresets: normalizeAmountPresets(amountsText),
      customDrinks,
    });
    if (ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  }

  function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
    return (
      <button
        onClick={onToggle}
        className="relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0"
        style={{
          background: on ? "var(--primary)" : "var(--switch-background)",
        }}
      >
        <span
          className="absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all duration-200"
          style={{ left: on ? "24px" : "4px" }}
        />
      </button>
    );
  }

  return (
    <div className="max-w-2xl space-y-5 sm:space-y-6">
      <div>
        <h2 className="font-semibold text-foreground text-2xl tracking-[-0.02em] mb-1">
          Settings
        </h2>
        <p className="text-xs text-muted-foreground">
          Configure your hydration goals and reminder preferences
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex sm:grid sm:grid-cols-5 gap-1 overflow-x-auto rounded-2xl border border-border bg-muted/70 p-1"
      >
        {[
          { key: "hydration", label: "Hydration" },
          { key: "drinks", label: "Drinks" },
          { key: "sound", label: "Sound" },
          { key: "notifications", label: "Notifications" },
          { key: "data", label: "Data" },
        ].map((tab) => {
          const active = activeSettingsTab === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={active}
              onClick={() =>
                setActiveSettingsTab(tab.key as SettingsTab)
              }
              className={[
                "shrink-0 sm:w-full px-3.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-150",
                active
                  ? "bg-card text-foreground shadow-card"
                  : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeSettingsTab === "hydration" && (
        <div className="bg-card border border-border rounded-3xl shadow-card divide-y divide-border">
          <div className="px-4 sm:px-5 py-4">
            <label className="block text-sm font-medium text-foreground mb-2">
              Daily Goal
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
              <input
                type="number"
                value={goal}
                onChange={(e) => setGoal(Number(e.target.value))}
                className="w-full sm:flex-1 bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 transition-colors"
                style={{ fontFamily: "Inter, sans-serif" }}
              />
              <span className="text-sm text-muted-foreground sm:shrink-0">
                ml / day
              </span>
            </div>
          </div>

          <div className="px-4 sm:px-5 py-4">
            <label className="block text-sm font-medium text-foreground mb-3">
              Reminder Interval
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[15, 30, 45, 60].map((v) => (
                <button
                  key={v}
                  onClick={() => setIntervalVal(v)}
                  className="py-2.5 rounded-xl border text-sm font-medium transition-all"
                  style={{
                    borderColor:
                      interval === v ? "var(--primary)" : "var(--border)",
                    background:
                      interval === v ? "var(--primary)" : "transparent",
                    color:
                      interval === v
                        ? "var(--primary-foreground)"
                        : "var(--muted-foreground)",
                    fontFamily: "Inter, sans-serif",
                  }}
                >
                  {v}m
                </button>
              ))}
            </div>
          </div>

          <div className="px-4 sm:px-5 py-4">
            <label className="block text-sm font-medium text-foreground mb-1">
              Snooze Durations
            </label>
            <p className="text-xs text-muted-foreground mb-2">
              Comma-separated values in minutes
            </p>
            <input
              type="text"
              value={snoozes}
              onChange={(e) => setSnoozes(e.target.value)}
              className="w-full bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 transition-colors"
              style={{ fontFamily: "Inter, sans-serif" }}
            />
          </div>

          <div className="px-4 sm:px-5 py-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">
                Enable Reminders
              </p>
              <p className="text-xs text-muted-foreground">
                Show popup alerts on schedule
              </p>
            </div>
            <Toggle on={enabled} onToggle={() => setEnabled((e) => !e)} />
          </div>

          <div className="px-4 sm:px-5 py-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Quiet hours
                </p>
                <p className="text-xs text-muted-foreground">
                  No reminders during these hours, for example at night
                </p>
              </div>
              <Toggle
                on={quietEnabled}
                onToggle={() => setQuietEnabled((v) => !v)}
              />
            </div>
            {quietEnabled && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-muted-foreground">From</span>
                  <input
                    type="time"
                    value={quietStart}
                    onChange={(e) => setQuietStart(e.target.value)}
                    className="mt-1 w-full bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-muted-foreground">Until</span>
                  <input
                    type="time"
                    value={quietEnd}
                    onChange={(e) => setQuietEnd(e.target.value)}
                    className="mt-1 w-full bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      {activeSettingsTab === "drinks" && (
        <div className="space-y-5">
          <div className="bg-card border border-border rounded-3xl shadow-card px-4 sm:px-5 py-4">
            <p className="text-sm font-medium text-foreground">
              Amount buttons
            </p>
            <p className="text-xs text-muted-foreground mb-2">
              The quick amounts (ml) shown when you record a drink. Up to 8,
              separated by commas.
            </p>
            <input
              type="text"
              inputMode="numeric"
              value={amountsText}
              onChange={(e) => setAmountsText(e.target.value)}
              className="w-full bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
            />
            <div className="flex flex-wrap gap-1.5 mt-3">
              {normalizeAmountPresets(amountsText).map((ml) => (
                <span
                  key={ml}
                  className="px-2.5 py-1 rounded-full bg-muted text-xs font-medium text-foreground tabular-nums"
                >
                  {ml} ml
                </span>
              ))}
            </div>
          </div>

          <div className="bg-card border border-border rounded-3xl shadow-card divide-y divide-border overflow-hidden">
            <div className="px-4 sm:px-5 py-4">
              <p className="text-sm font-medium text-foreground">Drinks</p>
              <p className="text-xs text-muted-foreground">
                Built-in drinks stay. Add your own below. A drink you have
                already logged can't be removed.
              </p>
            </div>
            {Object.entries(DRINKS).map(([id, d]) => (
              <DrinkRow key={id} drink={d} note="Built-in" />
            ))}
            {customDrinks.map((d) => (
              <DrinkRow
                key={d.id}
                drink={d}
                note={usedDrinkTypes.has(d.id) ? "In use" : "Custom"}
                onRemove={
                  usedDrinkTypes.has(d.id)
                    ? undefined
                    : () =>
                        setCustomDrinks((list) =>
                          list.filter((x) => x.id !== d.id),
                        )
                }
              />
            ))}
            <div className="px-4 sm:px-5 py-4 space-y-3">
              <p className="text-xs font-medium text-muted-foreground">
                Add a drink
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newDrinkLabel}
                  maxLength={24}
                  placeholder="e.g. Coconut water"
                  onChange={(e) => setNewDrinkLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addCustomDrink();
                  }}
                  className="flex-1 bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                />
                <button
                  onClick={addCustomDrink}
                  disabled={!newDrinkLabel.trim()}
                  className="px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-40"
                >
                  Add drink
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex gap-1.5" role="radiogroup" aria-label="Icon">
                  {(Object.keys(DRINK_ICON_COMPONENTS) as DrinkIconName[]).map(
                    (icon) => (
                      <button
                        key={icon}
                        role="radio"
                        aria-checked={newDrinkIcon === icon}
                        onClick={() => setNewDrinkIcon(icon)}
                        className={[
                          "grid place-items-center w-9 h-9 rounded-xl border transition-colors",
                          newDrinkIcon === icon
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:bg-muted",
                        ].join(" ")}
                        title={icon}
                      >
                        <DrinkTypeIcon iconName={icon} className="w-4 h-4" />
                      </button>
                    ),
                  )}
                </div>
                <div className="flex gap-1.5" role="radiogroup" aria-label="Colour">
                  {CUSTOM_DRINK_COLORS.map((c, i) => (
                    <button
                      key={c.light}
                      role="radio"
                      aria-checked={newDrinkColor === i}
                      onClick={() => setNewDrinkColor(i)}
                      className={[
                        "w-7 h-7 rounded-full border-2 transition-transform",
                        newDrinkColor === i
                          ? "border-foreground scale-110"
                          : "border-transparent",
                      ].join(" ")}
                      style={{ background: c.light }}
                      title={`Colour ${i + 1}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSettingsTab === "data" && (
        <div className="space-y-5">
          <div className="bg-card border border-border rounded-3xl shadow-card divide-y divide-border overflow-hidden">
            <div className="px-4 sm:px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Google Sheet sync
                </p>
                <p className="text-xs text-muted-foreground">
                  {syncStatus === "unauthorized"
                    ? "The sync key was rejected."
                    : syncStatus === "outdated"
                      ? "The save script is out of date. Redeploy it to sync."
                      : syncStatus === "offline"
                        ? "Can't reach Google Sheet right now."
                        : pendingCount > 0
                          ? `${pendingCount} change${pendingCount === 1 ? "" : "s"} waiting to sync.`
                          : "Everything is synced."}{" "}
                  Your data is always kept on this device too.
                </p>
              </div>
              <button
                onClick={onSyncNow}
                className="shrink-0 px-4 py-2 rounded-full border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted"
              >
                Sync now
              </button>
            </div>
            <div className="px-4 sm:px-5 py-4">
              <p className="text-sm font-medium text-foreground">Sync key</p>
              <p className="text-xs text-muted-foreground mb-2">
                Must match HYDRAA_KEY in the Apps Script&apos;s Script
                properties. It is stored only in this browser.
              </p>
              {!keyConfigured && (
                <p className="text-xs font-medium text-destructive mb-2">
                  Your save script has no key set yet, so anyone with its link
                  can read and change your data. Add HYDRAA_KEY in Apps Script
                  &gt; Project settings &gt; Script properties.
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type={showKey ? "text" : "password"}
                  value={syncKeyInput}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setSyncKeyInput(e.target.value)}
                  placeholder="Paste your sync key"
                  className="flex-1 bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowKey((v) => !v)}
                    className="px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-medium text-foreground hover:bg-muted"
                  >
                    {showKey ? "Hide" : "Show"}
                  </button>
                  <button
                    onClick={() => onSyncKeyChange(syncKeyInput)}
                    className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:brightness-110"
                  >
                    Save key
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-card border border-border rounded-3xl shadow-card px-4 sm:px-5 py-4">
            <p className="text-sm font-medium text-foreground">Backup file</p>
            <p className="text-xs text-muted-foreground mb-3">
              Download all your data as a file, or restore records from one. Restoring only adds records you don't have yet.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="px-4 py-2 rounded-full border border-border bg-card text-sm font-medium text-foreground hover:bg-muted transition-colors"
              >
                Download backup
              </button>
              <label className="px-4 py-2 rounded-full border border-border bg-card text-sm font-medium text-foreground hover:bg-muted transition-colors cursor-pointer">
                Restore from file
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportJson(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {activeSettingsTab === "sound" && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5 px-0.5">
            Notification Sound
          </p>
          <div className="bg-card border border-border rounded-3xl shadow-card divide-y divide-border">
            <div className="px-4 sm:px-5 py-4 flex items-start sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-primary" />
                ) : (
                  <VolumeX className="w-4 h-4 text-muted-foreground" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Play Sound on Reminder
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Plays audio when reminder popup appears
                  </p>
                </div>
              </div>
              <Toggle
                on={soundEnabled}
                onToggle={() => setSoundEnabled((e) => !e)}
              />
            </div>

            <div className="px-4 sm:px-5 py-4">
              <label className="block text-sm font-medium text-foreground mb-2.5">
                Sound
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SOUND_OPTIONS.map((s) => {
                  const active = soundChoice === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setSoundChoice(s.id)}
                      disabled={!soundEnabled}
                      className="py-2.5 px-3 rounded-xl border text-xs font-medium transition-all disabled:opacity-40"
                      style={{
                        borderColor: active
                          ? "var(--primary)"
                          : "var(--border)",
                        background: active ? "var(--primary)" : "transparent",
                        color: active
                          ? "var(--primary-foreground)"
                          : "var(--muted-foreground)",
                      }}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-4 sm:px-5 py-4">
              <div className="flex items-center justify-between mb-2.5">
                <label className="text-sm font-medium text-foreground">
                  Volume
                </label>
                <Num className="text-sm text-muted-foreground">
                  {Math.round(soundVolume * 100)}%
                </Num>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={soundVolume}
                onChange={(e) => setSoundVolume(Number(e.target.value))}
                disabled={!soundEnabled}
                className="w-full accent-primary disabled:opacity-40"
              />
              <div className="flex justify-end mt-3">
                <button
                  onClick={() => playTestSound(soundChoice, soundVolume)}
                  disabled={!soundEnabled || soundChoice === "none"}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Test Sound
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSettingsTab === "notifications" && (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5 px-0.5">
              Browser Notifications
            </p>

            <div className="bg-card border border-border rounded-3xl shadow-card divide-y divide-border">
              <div className="px-4 sm:px-5 py-4 space-y-3">
                <p className="text-sm font-medium text-foreground">
                  Reminder Quick Actions
                </p>
                <p className="text-xs text-muted-foreground">
                  Configure buttons shown in OS notification. Skip is always
                  included.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1.5">
                    <span className="text-xs text-muted-foreground">
                      Drink Amount (ml)
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={notificationQuickDrinkAmount}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setNotificationQuickDrinkAmount(
                          Number.isFinite(next) ? next : 0,
                        );
                      }}
                      className="w-full bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 transition-colors"
                      style={{ fontFamily: "Inter, sans-serif" }}
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs text-muted-foreground">
                      Snooze (minutes)
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={notificationQuickSnoozeMinutes}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setNotificationQuickSnoozeMinutes(
                          Number.isFinite(next) ? next : 0,
                        );
                      }}
                      className="w-full bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 transition-colors"
                      style={{ fontFamily: "Inter, sans-serif" }}
                    />
                  </label>
                </div>
              </div>

              {"Notification" in window ? (
                <>
                  <div className="px-4 sm:px-5 py-3 border-t border-border/70">
                    <p className="text-[11px] text-muted-foreground">
                      Status: Permission{" "}
                      <span
                        className={
                          notifPerm === "granted"
                            ? "font-semibold text-green-500"
                            : "font-semibold text-red-500"
                        }
                      >
                        {notifPerm}
                      </span>{" "}
                      · Web Notification API{" "}
                      <span
                        className={
                          notificationApiAvailable
                            ? "font-semibold text-green-500"
                            : "font-semibold text-red-500"
                        }
                      >
                        {notificationApiAvailable ? "available" : "unavailable"}
                      </span>{" "}
                      · Service Worker notifications{" "}
                      <span
                        className={
                          serviceWorkerNotificationAvailable
                            ? "font-semibold text-green-500"
                            : "font-semibold text-red-500"
                        }
                      >
                        {serviceWorkerNotificationAvailable
                          ? "available"
                          : "unavailable"}
                      </span>
                    </p>
                  </div>

                  <div className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Bell className="w-4 h-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          OS Notifications
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {notifPerm === "granted"
                            ? "Active — notifications should appear even when the tab is in background"
                            : notifPerm === "denied"
                              ? isEdgeBrowser
                                ? "Blocked — in Edge, click the lock icon in the address bar, open Site permissions, and allow Notifications"
                                : "Blocked — open site permissions in your browser and allow Notifications"
                              : "Click Enable, then Allow in the browser prompt"}
                        </p>
                      </div>
                    </div>
                    {notifPerm === "granted" ? (
                      <span className="shrink-0 text-xs font-medium text-green-500 bg-green-500/10 border border-green-500/20 px-2.5 py-1 rounded-full">
                        Allowed
                      </span>
                    ) : notifPerm === "denied" ? (
                      <span className="shrink-0 text-xs font-medium text-destructive bg-destructive/10 border border-destructive/20 px-2.5 py-1 rounded-full">
                        Blocked
                      </span>
                    ) : (
                      <button
                        onClick={async () => {
                          const granted = await requestNotificationPermission();
                          setNotifPerm(granted ? "granted" : "denied");
                        }}
                        className="shrink-0 px-4 py-1.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold hover:brightness-110 transition-all"
                      >
                        Enable
                      </button>
                    )}
                  </div>

                  {notifPerm === "granted" && (
                    <div className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-border/70">
                      <p className="text-xs text-muted-foreground">
                        Send a test notification right now
                      </p>
                      <button
                        onClick={async () => {
                          if (soundEnabled && soundChoice !== "none") {
                            playTestSound(soundChoice, soundVolume);
                          }
                          const timeStr = new Date().toLocaleTimeString([], {
                            hour: "numeric",
                            minute: "2-digit",
                          });
                          await sendOsNotification({
                            title: "Time to drink water",
                            body: `Test notification · ${timeStr}`,
                            tagPrefix: "hydraa-test",
                            allowReminderActions: true,
                            reminderActionSettings: {
                              drinkAmount:
                                normalizeNotificationQuickDrinkAmount(
                                  notificationQuickDrinkAmount,
                                ),
                              snoozeMinutes:
                                normalizeNotificationQuickSnoozeMinutes(
                                  notificationQuickSnoozeMinutes,
                                ),
                            },
                          });
                        }}
                        className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border text-xs font-medium text-foreground hover:bg-muted transition-colors"
                      >
                        <Bell className="w-3 h-3" /> Send Test
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="px-4 sm:px-5 py-4">
                  <p className="text-xs text-muted-foreground">
                    Browser notifications are unavailable in this environment.
                  </p>
                </div>
              )}
            </div>

            {"Notification" in window && notifPerm !== "granted" && (
              <p className="text-[11px] text-muted-foreground mt-2 px-0.5">
                {isEdgeBrowser
                  ? "For Edge: if status is Blocked, open the lock icon near the address bar, go to Site permissions, then allow Notifications and refresh this page."
                  : "If status is Blocked, open your browser site permissions, allow Notifications for this site, and refresh this page."}
              </p>
            )}
          </div>

          <div className="bg-card border border-border rounded-3xl shadow-card px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <p className="text-sm font-medium text-foreground">
                Test Reminder Popup
              </p>
              <p className="text-xs text-muted-foreground">
                Fires the reminder popup + OS notification immediately
              </p>
            </div>
            <button
              onClick={onTestReminder}
              className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full border border-border text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              <Bell className="w-3 h-3" /> Fire Now
            </button>
          </div>

          <div className="bg-card border border-border rounded-3xl shadow-card px-4 sm:px-5 py-4 space-y-2.5">
            <p className="text-sm font-medium text-foreground">
              No sound with notifications?
            </p>
            <ul className="text-xs text-muted-foreground space-y-1.5 list-disc pl-4">
              <li>
                Hydraa plays its own sound while it is open (a tab or the
                installed app). Click once anywhere in Hydraa after opening
                it, so the browser allows sound.
              </li>
              <li>
                The pop-up notification uses your system sound. Browsers
                can't play a custom sound there.
              </li>
              {browserUserAgent.includes("windows") && (
                <li>
                  Windows: Settings &gt; System &gt; Notifications &gt;{" "}
                  {isEdgeBrowser ? "Microsoft Edge" : "your browser"} &gt;
                  turn on "Play a sound when a notification arrives". Also turn
                  off Do not disturb.
                </li>
              )}
              {browserUserAgent.includes("mac os") && (
                <li>
                  macOS: System Settings &gt; Notifications &gt; your browser
                  &gt; turn on "Play sound for notifications". Also turn off
                  Focus.
                </li>
              )}
              {browserUserAgent.includes("android") && (
                <li>
                  Android: long-press a Hydraa notification &gt; Settings &gt;
                  set it to "Default" (alerting), not "Silent".
                </li>
              )}
              <li>
                Check that sound is on in Settings &gt; Sound, and the volume is
                not at 0.
              </li>
            </ul>
          </div>
        </div>
      )}

      {activeSettingsTab !== "data" && (
      <div className="pt-1 sm:pt-2 sm:flex sm:justify-end">
        <button
          onClick={save}
          disabled={isSaving}
          className="w-full sm:w-auto px-7 py-3 rounded-full bg-primary text-primary-foreground font-semibold text-sm shadow-card hover:brightness-110 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isSaving ? "Saving..." : saved ? "Saved ✓" : "Save Changes"}
        </button>
      </div>
      )}
    </div>
  );
}

type SettingsTab = "hydration" | "drinks" | "sound" | "notifications" | "data";

function DrinkRow({
  drink,
  note,
  onRemove,
}: {
  drink: DrinkConfig;
  note: string;
  onRemove?: () => void;
}) {
  return (
    <div className="px-4 sm:px-5 py-3 flex items-center gap-3">
      <span
        className="grid place-items-center w-8 h-8 rounded-full shrink-0"
        style={{ background: drink.colorLight + "22", color: drink.colorLight }}
      >
        <DrinkTypeIcon iconName={drink.iconName} className="w-4 h-4" />
      </span>
      <span className="flex-1 text-sm font-medium text-foreground truncate">
        {drink.label}
      </span>
      <span className="text-xs text-muted-foreground">{note}</span>
      {onRemove && (
        <button
          onClick={onRemove}
          className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          title={`Remove ${drink.label}`}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
