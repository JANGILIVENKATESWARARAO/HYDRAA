import { useState, useEffect, useRef, useCallback } from "react";
import { Sun, Moon, Bell, Download, Plus, X, Pause, Play, Droplet, RefreshCw, MoreHorizontal } from "lucide-react";
import { Toaster, toast } from "sonner";
import { BottomNav } from "./components/hydraa/BottomNav";
import { DashboardPage } from "./components/hydraa/DashboardPage";
import { HistoryPage } from "./components/hydraa/HistoryPage";
import { OnboardingModal } from "./components/hydraa/OnboardingModal";
import { RecordDrinkModal } from "./components/hydraa/RecordDrinkModal";
import { ReminderModal } from "./components/hydraa/ReminderModal";
import { SettingsPage } from "./components/hydraa/SettingsPage";
import { Sidebar } from "./components/hydraa/Sidebar";
import { SyncBadge } from "./components/hydraa/SyncBadge";
import { TrendsPage } from "./components/hydraa/TrendsPage";
import { Num } from "./components/hydraa/primitives";
import { buildDailyAverageIntervalData, buildDailyData, buildMonthlyData, buildRangedAverageIntervalData, buildRangedDailyData, buildRangedMonthlyData, getAverageConsumptionMinutesForRecords } from "./lib/chartData";
import { type DateRangePreset, computePresetRange } from "./lib/dateRange";
import { getAllDrinks } from "./lib/drinks";
import { downloadBlob, extractParts, formatAgo, greetingForHour, todayStr } from "./lib/format";
import { REMINDER_NOTIFICATION_EVENT, type ReminderNotificationAction, fireNativeNotification, normalizeNotificationQuickDrinkAmount, normalizeNotificationQuickSnoozeMinutes, requestNotificationPermission } from "./lib/notifications";
import { isInQuietHours, msUntilQuietEnd } from "./lib/quietHours";
import { getDefaultSoundChoice, installSoundUnlock, isReminderSoundPlaying, onSoundBlocked, playTestSound, preloadSound, startReminderSound, stopReminderSound } from "./lib/sound";
import { ensureUniqueRecordIds, getDefaultState, getGoalForDate, mergeDefaults } from "./lib/state";
import { getBestStreak, getCurrentStreak } from "./lib/stats";
import { type RemoteState, SyncAuthError, type SyncOp, type SyncStatus, applyOps, classifySyncError, compactQueue, diffStates, fetchRemoteState, fetchWorkbookXml, loadCache, loadQueue, newRecordId, pushOps, saveCache, saveQueue, setSyncKey, syncErrorMessage } from "./lib/sync";
import type { AppState, DrinkType, HydrationRecord, TabKey, ThemeMode } from "./lib/types";
import { useMediaQuery } from "./lib/useMediaQuery";
import { useTheme } from "./lib/useTheme";

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const { mode, setMode, isDark } = useTheme();
  const [appState, setAppState] = useState<AppState>(() => getDefaultState());
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [showReminder, setShowReminder] = useState(false);
  const [showRecord, setShowRecord] = useState(false);
  const [dlFlash, setDlFlash] = useState(false);
  const [loadingAction, setLoadingAction] = useState<
    "backup" | "export" | "settings" | null
  >(null);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [autoBackupLoading, setAutoBackupLoading] = useState(false);
  const [autoBackupProgress, setAutoBackupProgress] = useState(0);
  const [editingRecord, setEditingRecord] = useState<HydrationRecord | null>(
    null,
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const [snoozeTimer, setSnoozeTimer] = useState<{
    endsAt: number;
    pausedRemaining: number | null;
  } | null>(null);
  const [countdown, setCountdown] = useState("");
  const [nextReminderEndsAt, setNextReminderEndsAt] = useState<number | null>(
    null,
  );
  const [nextReminderCountdown, setNextReminderCountdown] = useState("");
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const [dateRangePreset, setDateRangePreset] =
    useState<DateRangePreset>("today");
  const [dateRangeStart, setDateRangeStart] = useState(todayStr());
  const [dateRangeEnd, setDateRangeEnd] = useState(todayStr());
  const reminderRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snoozeRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mobileActionsRef = useRef<HTMLDivElement>(null);
  const hydratedRef = useRef(false);
  // const exportQueuedRef = useRef(false);
  const [expandedHistoryDates, setExpandedHistoryDates] = useState<Set<string>>(
    new Set([todayStr()]),
  );
  // Always-fresh ref so callbacks closed in timeouts can read latest state
  const appStateRef = useRef(appState);
  const lastAddedIdRef = useRef<string | null>(null);
  const localDrinkChangeRef = useRef(false);
  const [celebrating, setCelebrating] = useState(false);
  const prevTodayTotalRef = useRef<number | null>(null);
  const isNarrow = useMediaQuery("(max-width: 767px)");
  useEffect(() => {
    appStateRef.current = appState;
  }, [appState]);

  useEffect(() => {
    const uniqueRecords = ensureUniqueRecordIds(appState.records);
    const changed = uniqueRecords.some((record, index) => {
      return record.id !== appState.records[index]?.id;
    });

    if (!changed) return;

    const nextState: AppState = {
      ...appStateRef.current,
      records: uniqueRecords,
    };
    appStateRef.current = nextState;
    setAppState(nextState);
  }, [appState.records]);

  useEffect(() => {
    if (!loadingAction) {
      setLoadingProgress(0);
      return;
    }
    setLoadingProgress(14);
    const id = setInterval(() => {
      setLoadingProgress((prev) =>
        Math.min(prev + Math.max((95 - prev) * 0.12, 2), 95),
      );
    }, 180);
    return () => clearInterval(id);
  }, [loadingAction]);

  useEffect(() => {
    if (!autoBackupLoading) {
      setAutoBackupProgress(0);
      return;
    }
    setAutoBackupProgress(14);
    const id = setInterval(() => {
      setAutoBackupProgress((prev) =>
        Math.min(prev + Math.max((95 - prev) * 0.12, 2), 95),
      );
    }, 180);
    return () => clearInterval(id);
  }, [autoBackupLoading]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (
        mobileActionsRef.current &&
        !mobileActionsRef.current.contains(e.target as Node)
      ) {
        setMobileActionsOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (loadingAction) {
      setMobileActionsOpen(false);
    }
  }, [loadingAction]);

  // ── Sync engine ─────────────────────────────────────────────────────────
  // The app works from a copy in this browser. Each change is queued as a
  // small operation and merged into the Google Sheet by the Apps Script.
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [pendingCount, setPendingCount] = useState(() => loadQueue().length);
  const [remoteChecked, setRemoteChecked] = useState(false);
  const [keyConfigured, setKeyConfigured] = useState(true);
  const syncedStateRef = useRef<AppState | null>(null);
  const queueRef = useRef<SyncOp[]>(loadQueue());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushingRef = useRef(false);
  const themeDirtyRef = useRef(false);
  const lastSyncedThemeRef = useRef<ThemeMode | null>(null);
  const syncStatusRef = useRef<SyncStatus>("idle");
  const modeRef = useRef(mode);

  function updateSyncStatus(next: SyncStatus) {
    const prev = syncStatusRef.current;
    syncStatusRef.current = next;
    setSyncStatus(next);
    if (next !== prev && next !== "idle" && next !== "syncing") {
      toast.error(syncErrorMessage(next), { id: "hydraa-sync" });
    }
  }

  function finishLoading() {
    setLoadingProgress(100);
    setTimeout(() => {
      setLoadingAction(null);
      setLoadingProgress(0);
    }, 250);
  }

  function finishAutoBackupLoading() {
    setAutoBackupProgress(100);
    setTimeout(() => {
      setAutoBackupLoading(false);
      setAutoBackupProgress(0);
    }, 250);
  }

  function adoptRemote(remote: RemoteState) {
    const merged = applyOps(remote.state, queueRef.current);
    syncedStateRef.current = merged;
    appStateRef.current = merged;
    setAppState(merged);
    lastSyncedThemeRef.current = remote.theme;
    modeRef.current = remote.theme;
    setMode(remote.theme);
    setKeyConfigured(remote.keyConfigured);
    saveCache(merged, remote.theme);
  }

  function scheduleFlush(delay = 800) {
    if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    flushTimerRef.current = setTimeout(() => {
      void flushQueue();
    }, delay);
  }

  async function flushQueue(): Promise<boolean> {
    if (flushTimerRef.current) {
      clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    if (flushingRef.current) return false;
    if (!queueRef.current.length && !themeDirtyRef.current) return true;
    flushingRef.current = true;
    updateSyncStatus("syncing");
    setAutoBackupLoading(true);
    const sending = queueRef.current;
    themeDirtyRef.current = false;
    try {
      const remote = await pushOps(sending, modeRef.current);
      queueRef.current = queueRef.current.slice(sending.length);
      saveQueue(queueRef.current);
      setPendingCount(queueRef.current.length);
      if (remote) adoptRemote(remote);
      updateSyncStatus("idle");
      if (queueRef.current.length) scheduleFlush(300);
      return true;
    } catch (error) {
      console.error("Sync failed:", error);
      updateSyncStatus(classifySyncError(error));
      return false;
    } finally {
      flushingRef.current = false;
      finishAutoBackupLoading();
    }
  }

  /** Queues whatever changed since the last recorded state, then syncs in the background. */
  function runAutoBackup(stateSnapshot: AppState, _message?: string) {
    const base = syncedStateRef.current ?? getDefaultState();
    const ops = diffStates(base, stateSnapshot);
    syncedStateRef.current = stateSnapshot;
    saveCache(stateSnapshot, modeRef.current);
    if (!ops.length) return;
    queueRef.current = compactQueue([...queueRef.current, ...ops]);
    saveQueue(queueRef.current);
    setPendingCount(queueRef.current.length);
    scheduleFlush();
  }

  async function refreshFromSheet() {
    if (flushingRef.current || queueRef.current.length) return;
    try {
      const remote = await fetchRemoteState();
      if (remote && !flushingRef.current && !queueRef.current.length) {
        adoptRemote(remote);
        updateSyncStatus("idle");
      }
    } catch (error) {
      updateSyncStatus(classifySyncError(error));
    }
  }

  // Theme changes are sent along with the next sync.
  useEffect(() => {
    modeRef.current = mode;
    if (!hydratedRef.current) return;
    saveCache(appStateRef.current, mode);
    if (lastSyncedThemeRef.current && lastSyncedThemeRef.current !== mode) {
      themeDirtyRef.current = true;
      scheduleFlush();
    }
  }, [mode]);

  // Load: show the local copy at once, then refresh from the Sheet.
  useEffect(() => {
    let cancelled = false;
    const cached = loadCache();
    if (cached) {
      const local = applyOps(cached.state, queueRef.current);
      syncedStateRef.current = local;
      appStateRef.current = local;
      setAppState(local);
      modeRef.current = cached.theme;
      setMode(cached.theme);
      hydratedRef.current = true;
      setLoaded(true);
    }
    (async () => {
      try {
        const remote = await fetchRemoteState();
        if (!cancelled && remote) {
          adoptRemote(remote);
          updateSyncStatus("idle");
        }
      } catch (err) {
        console.error("Error loading data from Google Sheet:", err);
        if (!cancelled) updateSyncStatus(classifySyncError(err));
      } finally {
        if (!cancelled) {
          if (!syncedStateRef.current) {
            syncedStateRef.current = appStateRef.current;
          }
          hydratedRef.current = true;
          setLoaded(true);
          setRemoteChecked(true);
          requestNotificationPermission();
          if (queueRef.current.length) scheduleFlush(300);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Pick up changes made on other devices when the app comes back into view.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") void refreshFromSheet();
    }
    function onOnline() {
      void flushQueue();
    }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) {
      return;
    }

    navigator.serviceWorker
      .register("/hydraa-sw.js")
      .catch((error) =>
        console.warn("Service worker registration failed:", error),
      );
  }, []);

  // Live countdown ticker for snooze timer
  useEffect(() => {
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    if (!snoozeTimer) {
      setCountdown("");
      return;
    }
    const update = () => {
      setSnoozeTimer((st) => {
        if (!st) return st;
        if (st.pausedRemaining !== null) {
          const mm = Math.floor(st.pausedRemaining / 60000);
          const ss = Math.floor((st.pausedRemaining % 60000) / 1000);
          setCountdown(`${mm}:${String(ss).padStart(2, "0")}`);
          return st;
        }
        const rem = Math.max(0, st.endsAt - Date.now());
        const mm = Math.floor(rem / 60000);
        const ss = Math.floor((rem % 60000) / 1000);
        setCountdown(`${mm}:${String(ss).padStart(2, "0")}`);
        return st;
      });
    };
    update();
    countdownRef.current = setInterval(update, 1000);
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [snoozeTimer]);

  // Turn sound on with the first click/tap, and warn if the browser blocks it.
  useEffect(() => {
    const removeUnlock = installSoundUnlock(
      () => appStateRef.current.soundChoice,
    );
    const removeBlocked = onSoundBlocked(() => {
      toast.warning("Your browser blocked the reminder sound.", {
        id: "hydraa-sound-blocked",
        description: "Click once anywhere in Hydraa to turn sound on.",
        duration: 10000,
        action: {
          label: "Turn on sound",
          onClick: () => {
            const s = appStateRef.current;
            playTestSound(s.soundChoice, s.soundVolume);
          },
        },
      });
    });
    return () => {
      removeUnlock();
      removeBlocked();
    };
  }, []);

  useEffect(() => {
    preloadSound(appState.soundChoice);
  }, [appState.soundChoice]);

  /** Starts the reminder sound right away, together with the popup and OS notification. */
  function playReminderSoundNow() {
    const s = appStateRef.current;
    if (!s.soundEnabled || s.soundChoice === "none") return;
    startReminderSound(s.soundChoice, s.soundVolume);
  }

  // The sound keeps repeating while the reminder popup is open, and stops
  // when it closes. (It also starts directly in openReminderAlert, so it
  // plays at the same moment as the OS notification.)
  useEffect(() => {
    if (!showReminder) {
      stopReminderSound();
      return;
    }
    if (!appState.soundEnabled || appState.soundChoice === "none") {
      stopReminderSound();
      return;
    }
    if (!isReminderSoundPlaying()) {
      startReminderSound(appState.soundChoice, appState.soundVolume);
    }
  }, [
    showReminder,
    appState.soundEnabled,
    appState.soundChoice,
    appState.soundVolume,
  ]);

  useEffect(() => () => stopReminderSound(), []);

  // One-time repair: while the sound files couldn't be found, "silent" was
  // the only option and got saved. Switch back to a real sound once.
  useEffect(() => {
    if (!loaded || !remoteChecked) return;
    const FIX_KEY = "hydraa:soundChoiceFix:v1";
    try {
      if (localStorage.getItem(FIX_KEY)) return;
      localStorage.setItem(FIX_KEY, "1");
    } catch {
      return;
    }
    const s = appStateRef.current;
    const fallback = getDefaultSoundChoice();
    if (s.soundEnabled && s.soundChoice === "none" && fallback !== "none") {
      const next = { ...s, soundChoice: fallback };
      appStateRef.current = next;
      setAppState(next);
      runAutoBackup(next);
    }
  }, [loaded, remoteChecked]);

  const isHydratingFromExcelRef = useRef(true);

  useEffect(() => {
    if (!appState.reminderEnabled || showReminder || snoozeTimer) {
      setNextReminderCountdown("");
      return;
    }

    const update = () => {
      if (!nextReminderEndsAt) {
        setNextReminderCountdown("");
        return;
      }
      const rem = Math.max(0, nextReminderEndsAt - Date.now());
      const mm = Math.floor(rem / 60000);
      const ss = Math.floor((rem % 60000) / 1000);
      setNextReminderCountdown(`${mm}:${String(ss).padStart(2, "0")}`);
    };

    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [appState.reminderEnabled, nextReminderEndsAt, showReminder, snoozeTimer]);

  useEffect(() => {
    if (isHydratingFromExcelRef.current) {
      return;
    }

    // queueExport();
  }, [appState]);

  function openReminderAlert() {
    const s = appStateRef.current;
    if (isInQuietHours(s)) {
      // Quiet hours: wait until they end, then remind.
      scheduleReminder(msUntilQuietEnd(s) + 1000);
      return;
    }
    const todayDate = todayStr();
    // All drinks count toward the daily goal.
    const todayTotalAmount = s.records
      .filter((r) => r.date === todayDate && r.type === "drink")
      .reduce((sum, r) => sum + r.amount, 0);
    const goal = getGoalForDate(s, todayDate);
    void fireNativeNotification(todayTotalAmount, goal, {
      drinkAmount: s.notificationQuickDrinkAmount,
      snoozeMinutes: s.notificationQuickSnoozeMinutes,
    });
    playReminderSoundNow();
    setShowReminder(true);
  }

  const scheduleReminder = useCallback(
    (ms: number) => {
      if (reminderRef.current) clearTimeout(reminderRef.current);
      setNextReminderEndsAt(Date.now() + ms);
      reminderRef.current = setTimeout(() => {
        const s = appStateRef.current;
        if (!s.reminderEnabled) return;
        setNextReminderEndsAt(null);
        if (isInQuietHours(s)) {
          scheduleReminder(msUntilQuietEnd(s) + 1000);
          return;
        }
        openReminderAlert();
      }, ms);
    },
    [appState.reminderEnabled],
  );

  useEffect(() => {
    if (appState.reminderEnabled)
      scheduleReminder(appState.reminderInterval * 60000);
    else if (reminderRef.current) {
      clearTimeout(reminderRef.current);
      setNextReminderEndsAt(null);
      setNextReminderCountdown("");
    }
    return () => {
      if (reminderRef.current) clearTimeout(reminderRef.current);
    };
  }, [appState.reminderEnabled, appState.reminderInterval, scheduleReminder]);

  // ── record helpers ────────────────────────────────────────────────────────

  function computeWaterTotal(date: string, amount: number, dt: DrinkType) {
    const prev = appStateRef.current.records
      .filter(
        (r) => r.date === date && r.type === "drink" && r.drinkType === "water",
      )
      .reduce((s, r) => s + r.amount, 0);
    return dt === "water" ? prev + amount : prev;
  }

  function addRecord(patch: Omit<HydrationRecord, "id" | "dailyWaterTotal">) {
    const water =
      patch.type === "drink"
        ? computeWaterTotal(patch.date, patch.amount, patch.drinkType)
        : 0;
    const record: HydrationRecord = {
      id: newRecordId(patch.timestamp),
      dailyWaterTotal: water,
      ...patch,
    };
    const current = appStateRef.current;
    const nextState: AppState = {
      ...current,
      records: [...current.records, record].sort(
        (a, b) => b.timestamp - a.timestamp,
      ),
    };
    appStateRef.current = nextState;
    setAppState(nextState);
    lastAddedIdRef.current = record.id;
    if (record.type === "drink") localDrinkChangeRef.current = true;
    return nextState;
  }

  function toastWithUndo(text: string, id: string) {
    toast.success(text, {
      duration: 6000,
      action: {
        label: "Undo",
        onClick: () => {
          handleDeleteRecord(id);
          toast("Removed.");
        },
      },
    });
  }

  function drinkLabel(dt: DrinkType) {
    return (allDrinks[dt]?.label ?? dt).toLowerCase();
  }

  function clearSnoozeTimer() {
    if (snoozeRef.current) {
      clearTimeout(snoozeRef.current);
      snoozeRef.current = null;
    }
    setSnoozeTimer(null);
  }

  function handleReminderDrink(ml: number) {
    const ts = Date.now();
    const { date, time } = extractParts(ts);
    const nextState = addRecord({
      date,
      time,
      timestamp: ts,
      amount: ml,
      drinkType: "water",
      type: "drink",
      source: "reminder",
    });
    const addedId = lastAddedIdRef.current;
    void runAutoBackup(nextState);
    if (addedId) toastWithUndo(`Added ${ml} ml water`, addedId);
    clearSnoozeTimer();
    setShowReminder(false);
    scheduleReminder(appState.reminderInterval * 60000);
  }

  function handleManualRecord({
    drinkType,
    amount,
    timestamp,
  }: {
    drinkType: DrinkType;
    amount: number;
    timestamp: number;
  }) {
    const { date, time } = extractParts(timestamp);
    const nextState = addRecord({
      date,
      time,
      timestamp,
      amount,
      drinkType,
      type: "drink",
      source: "manual",
    });
    const addedId = lastAddedIdRef.current;

    if (snoozeTimer) {
      const skipTs = Date.now();
      const skipParts = extractParts(skipTs);
      addRecord({
        date: skipParts.date,
        time: skipParts.time,
        timestamp: skipTs,
        amount: 0,
        drinkType: "water",
        type: "skip",
        source: "manual",
      });
      clearSnoozeTimer();
      toast.info("Snooze stopped after manual drink.");
    }

    if (appStateRef.current.reminderEnabled) {
      scheduleReminder(appStateRef.current.reminderInterval * 60000);
    }

    // Sync the latest state so a stopped snooze is saved too.
    void nextState;
    void runAutoBackup(appStateRef.current);
    if (addedId) {
      toastWithUndo(`Added ${amount} ml ${drinkLabel(drinkType)}`, addedId);
    }
  }

  function handleRepeatLast() {
    const last = appStateRef.current.records.find((r) => r.type === "drink");
    if (!last) return;
    handleManualRecord({
      drinkType: last.drinkType,
      amount: last.amount,
      timestamp: Date.now(),
    });
  }

  function handleUpdateRecord({
    drinkType,
    amount,
    timestamp,
  }: {
    drinkType: DrinkType;
    amount: number;
    timestamp: number;
  }) {
    if (!editingRecord) return;
    const { date, time } = extractParts(timestamp);
    const waterExcludingSelf = appStateRef.current.records
      .filter(
        (r) =>
          r.date === date &&
          r.type === "drink" &&
          r.drinkType === "water" &&
          r.id !== editingRecord.id,
      )
      .reduce((s, r) => s + r.amount, 0);
    const dailyWaterTotal =
      drinkType === "water" ? waterExcludingSelf + amount : waterExcludingSelf;
    const updated: HydrationRecord = {
      ...editingRecord,
      date,
      time,
      timestamp,
      amount,
      drinkType,
      dailyWaterTotal,
    };
    const current = appStateRef.current;
    const nextState: AppState = {
      ...current,
      records: current.records
        .map((r) => (r.id === editingRecord.id ? updated : r))
        .sort((a, b) => b.timestamp - a.timestamp),
    };
    appStateRef.current = nextState;
    setAppState(nextState);
    void runAutoBackup(nextState, "Record modified and saved to Google Sheet.");
    setEditingRecord(null);
  }

  function handleDeleteRecord(id: string) {
    const current = appStateRef.current;
    const nextState: AppState = {
      ...current,
      records: current.records.filter((r) => r.id !== id),
    };
    appStateRef.current = nextState;
    setAppState(nextState);
    void runAutoBackup(nextState, "Record deleted and saved to Google Sheet.");
    setDeletingId(null);
  }

  function handleSnooze(min: number) {
    const ts = Date.now();
    const { date, time } = extractParts(ts);
    const nextState = addRecord({
      date,
      time,
      timestamp: ts,
      amount: 0,
      drinkType: "water",
      type: "snooze",
      source: "reminder",
      snoozeDuration: min,
    });
    void runAutoBackup(nextState, "Snooze recorded and saved to Google Sheet.");
    setShowReminder(false);
    if (snoozeRef.current) clearTimeout(snoozeRef.current);
    const ms = min * 60000;
    snoozeRef.current = setTimeout(() => {
      setSnoozeTimer(null);
      openReminderAlert();
    }, ms);
    setSnoozeTimer({ endsAt: Date.now() + ms, pausedRemaining: null });
  }

  function handlePauseSnooze() {
    if (!snoozeTimer || snoozeTimer.pausedRemaining !== null) return;
    const remaining = Math.max(0, snoozeTimer.endsAt - Date.now());
    if (snoozeRef.current) {
      clearTimeout(snoozeRef.current);
      snoozeRef.current = null;
    }
    setSnoozeTimer({ endsAt: snoozeTimer.endsAt, pausedRemaining: remaining });
  }

  function handleResumeSnooze() {
    if (!snoozeTimer || snoozeTimer.pausedRemaining === null) return;
    const ms = snoozeTimer.pausedRemaining;
    snoozeRef.current = setTimeout(() => {
      setSnoozeTimer(null);
      openReminderAlert();
    }, ms);
    setSnoozeTimer({ endsAt: Date.now() + ms, pausedRemaining: null });
  }

  function handleCancelSnooze() {
    clearSnoozeTimer();
    scheduleReminder(appState.reminderInterval * 60000);
  }

  function handleSkip() {
    const ts = Date.now();
    const { date, time } = extractParts(ts);
    const nextState = addRecord({
      date,
      time,
      timestamp: ts,
      amount: 0,
      drinkType: "water",
      type: "skip",
      source: "reminder",
    });
    void runAutoBackup(
      nextState,
      "Reminder skipped and saved to Google Sheet.",
    );
    clearSnoozeTimer();
    setShowReminder(false);
    scheduleReminder(appState.reminderInterval * 60000);
    // queueExport();
  }

  const handleReminderNotificationAction = useCallback(
    (rawAction: string | undefined) => {
      const action = (rawAction ??
        "hydraa-open-reminder") as ReminderNotificationAction;

      if (action.startsWith("hydraa-drink-")) {
        const amount = normalizeNotificationQuickDrinkAmount(
          Number(action.replace("hydraa-drink-", "")),
        );
        handleReminderDrink(amount);
        return;
      }

      if (action.startsWith("hydraa-snooze-")) {
        const minutes = normalizeNotificationQuickSnoozeMinutes(
          Number(action.replace("hydraa-snooze-", "")),
        );
        handleSnooze(minutes);
        toast.info(`Reminder snoozed for ${minutes} minutes.`);
        return;
      }

      if (action === "hydraa-skip") {
        handleSkip();
        toast.info("Reminder skipped from notification.");
        return;
      }

      playReminderSoundNow();
      setShowReminder(true);
    },
    [handleReminderDrink, handleSkip, handleSnooze],
  );

  useEffect(() => {
    const onWindowNotificationAction = (event: Event) => {
      const custom = event as CustomEvent<{ action?: string }>;
      handleReminderNotificationAction(custom.detail?.action);
    };

    const onServiceWorkerMessage = (event: MessageEvent) => {
      const payload = event.data as
        | { type?: string; action?: string }
        | undefined;
      if (!payload || payload.type !== "HYDRAA_NOTIFICATION_ACTION") {
        return;
      }
      handleReminderNotificationAction(payload.action);
    };

    window.addEventListener(
      REMINDER_NOTIFICATION_EVENT,
      onWindowNotificationAction as EventListener,
    );

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener(
        "message",
        onServiceWorkerMessage,
      );
    }

    return () => {
      window.removeEventListener(
        REMINDER_NOTIFICATION_EVENT,
        onWindowNotificationAction as EventListener,
      );
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener(
          "message",
          onServiceWorkerMessage,
        );
      }
    };
  }, [handleReminderNotificationAction]);

  async function handleDownload() {
    setLoadingAction("export");
    setDlFlash(true);
    try {
      const workbookXml = await fetchWorkbookXml();
      if (!workbookXml.trim()) {
        throw new Error("Received empty workbook export from Google Sheet");
      }
      const blob = new Blob([workbookXml], {
        type: "application/vnd.ms-excel",
      });
      downloadBlob(blob, "HYDRAA.xls");
      toast.success("Export completed successfully.");
    } catch (error: any) {
      console.error("Export failed:", error);
      toast.error("Failed to download workbook export from Google Sheet.");
    } finally {
      finishLoading();
      setTimeout(() => setDlFlash(false), 2000);
    }
  }

  async function handleBackup() {
    setLoadingAction("backup");
    try {
      const pushed = await flushQueue();
      if (!pushed) throw lastSyncError();
      const remote = await fetchRemoteState();
      if (remote) adoptRemote(remote);
      updateSyncStatus("idle");
      toast.success("Synced with Google Sheet.", { id: "hydraa-sync" });
    } catch (error: any) {
      console.error("Sync failed:", error);
      const status = classifySyncError(error);
      syncStatusRef.current = status;
      setSyncStatus(status);
      toast.error(syncErrorMessage(status), { id: "hydraa-sync" });
    } finally {
      finishLoading();
    }
  }

  function lastSyncError() {
    const status = syncStatusRef.current;
    if (status === "unauthorized") return new SyncAuthError("unauthorized");
    if (status === "outdated") return new Error("no xml or state in payload");
    return new Error("offline");
  }

  async function handleSettingsSave(p: Partial<AppState>): Promise<boolean> {
    setLoadingAction("settings");
    try {
      const current = appStateRef.current;
      const today = todayStr();
      const { dailyGoal: todayGoalInput, ...rest } = p;
      const next: AppState = { ...current, ...rest };
      if (todayGoalInput !== undefined) {
        const existing = next.dailyGoals.filter((g) => g.date !== today);
        next.dailyGoals = [...existing, { date: today, goal: todayGoalInput }];
      }
      appStateRef.current = next;
      setAppState(next);
      runAutoBackup(next);
      const synced = await flushQueue();
      if (synced) toast.success("Settings saved.");
      else toast.success("Settings saved on this device. They will sync later.");
      return true;
    } catch (error: any) {
      console.error("Settings save failed:", error);
      toast.error("Failed to save settings.");
      return false;
    } finally {
      finishLoading();
    }
  }

  function handleOnboardingFinish(values: {
    dailyGoal: number;
    reminderInterval: number;
    quietHoursEnabled: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
  }) {
    const current = appStateRef.current;
    const today = todayStr();
    const next: AppState = {
      ...current,
      ...values,
      dailyGoals: [
        ...current.dailyGoals.filter((g) => g.date !== today),
        { date: today, goal: values.dailyGoal },
      ],
      onboarded: true,
    };
    appStateRef.current = next;
    setAppState(next);
    runAutoBackup(next);
    void flushQueue();
    toast.success("You're all set. Stay hydrated!");
  }

  function handleOnboardingSkip() {
    const next: AppState = { ...appStateRef.current, onboarded: true };
    appStateRef.current = next;
    setAppState(next);
    runAutoBackup(next);
  }

  function handleSyncKeyChange(key: string) {
    setSyncKey(key.trim());
    syncStatusRef.current = "idle";
    setSyncStatus("idle");
    void (async () => {
      const ok = await flushQueue();
      if (ok) await refreshFromSheet();
    })();
  }

  function toggleHistoryDate(date: string) {
    setExpandedHistoryDates((prev) => {
      const next = new Set(prev);

      if (next.has(date)) {
        next.delete(date);
      } else {
        next.add(date);
      }

      return next;
    });
  }

  // ── date range filter handlers ─────────────────────────────────────────────

  function handlePresetChange(preset: DateRangePreset) {
    setDateRangePreset(preset);
    if (preset !== "custom") {
      const { start, end } = computePresetRange(
        preset,
        appStateRef.current.records,
      );
      setDateRangeStart(start);
      setDateRangeEnd(end);
    }
  }

  function handleRangeStartChange(value: string) {
    setDateRangePreset("custom");
    setDateRangeStart(value);
  }

  function handleRangeEndChange(value: string) {
    setDateRangePreset("custom");
    setDateRangeEnd(value);
  }

  const today = todayStr();
  const todayGoal = getGoalForDate(appState, today);
  const todayRecs = appState.records.filter((r) => r.date === today);
  const todayDrinks = todayRecs.filter((r) => r.type === "drink");
  const todayTotal = todayDrinks.reduce((s, r) => s + r.amount, 0);
  const drinkRecsAsc = [...todayDrinks].reverse();
  const firstDrink = drinkRecsAsc[0];
  const lastDrink = drinkRecsAsc[drinkRecsAsc.length - 1];
  const timeSinceLast = lastDrink
    ? formatAgo(Date.now() - lastDrink.timestamp)
    : "—";
  // All drinks count toward the goal.
  const pct = todayGoal > 0 ? Math.min((todayTotal / todayGoal) * 100, 100) : 0;
  const todayGoalPct =
    todayGoal > 0 ? Math.min((todayTotal / todayGoal) * 100, 100) : 0;
  const reminderRecs = todayRecs.filter((r) => r.source === "reminder");
  const allDrinks = getAllDrinks(appState.customDrinks);
  const allDrinkKeys = Object.keys(allDrinks);
  const lastDrinkAny = appState.records.find((r) => r.type === "drink");
  const currentStreak = getCurrentStreak(appState);
  const bestStreak = getBestStreak(appState);
  const quietNow = isInQuietHours(appState);
  // ── JSON backup / restore ─────────────────────────────────────────────────
  function handleExportJson() {
    const payload = {
      app: "hydraa",
      version: 2,
      exportedAt: new Date().toISOString(),
      theme: mode,
      state: appStateRef.current,
    };
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
      `hydraa-backup-${todayStr()}.json`,
    );
    toast.success("Backup downloaded.");
  }

  async function handleImportJson(file: File) {
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = mergeDefaults(parsed?.state ?? parsed);
      const current = appStateRef.current;
      const known = new Set(current.records.map((r) => r.id));
      const added = incoming.records.filter((r) => r?.id && !known.has(r.id));
      if (!added.length) {
        toast.info("Nothing new to import. All records are already here.");
        return;
      }
      const next: AppState = {
        ...current,
        records: [...current.records, ...added].sort(
          (a, b) => b.timestamp - a.timestamp,
        ),
      };
      appStateRef.current = next;
      setAppState(next);
      runAutoBackup(next);
      toast.success(`Imported ${added.length} record${added.length === 1 ? "" : "s"}.`);
    } catch (error) {
      console.error("Import failed:", error);
      toast.error("That file is not a Hydraa backup.");
    }
  }

  // ── Keyboard shortcuts: N = new drink, 1-4 = switch page ─────────────────
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable) return;
      if (showRecord || showReminder) return;
      const tabs: TabKey[] = ["dashboard", "history", "trends", "settings"];
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setShowRecord(true);
      } else if (/^[1-4]$/.test(e.key)) {
        setActiveTab(tabs[Number(e.key) - 1]);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showRecord, showReminder]);

  const showOnboarding =
    loaded &&
    remoteChecked &&
    !appState.onboarded &&
    appState.records.length === 0;

  const todayByType = allDrinkKeys
    .map((dt) => ({
      dt,
      amount: todayDrinks
        .filter((r) => r.drinkType === dt)
        .reduce((s, r) => s + r.amount, 0),
    }))
    .filter((x) => x.amount > 0);

  const dailyData = buildDailyData(appState.records, allDrinkKeys, 7);
  const avgIntervalDailyData = buildDailyAverageIntervalData(
    appState.records,
    7,
  );
  const monthlyData = buildMonthlyData(appState.records, allDrinkKeys, 6);
  const todayAvgConsumptionMinutes =
    getAverageConsumptionMinutesForRecords(todayDrinks);

  // Ranged chart data driven by the date range filter
  const rangedDaysDiff = Math.round(
    (new Date(dateRangeEnd + "T12:00:00").getTime() -
      new Date(dateRangeStart + "T12:00:00").getTime()) /
      (1000 * 60 * 60 * 24),
  );
  const trendsUseDaily = rangedDaysDiff <= 90;
  const trendsChartData = trendsUseDaily
    ? buildRangedDailyData(
        appState.records,
        allDrinkKeys,
        dateRangeStart,
        dateRangeEnd,
      )
    : buildRangedMonthlyData(
        appState.records,
        allDrinkKeys,
        dateRangeStart,
        dateRangeEnd,
      );
  const trendsAvgIntervalData = trendsUseDaily
    ? buildRangedAverageIntervalData(
        appState.records,
        dateRangeStart,
        dateRangeEnd,
      )
    : [];
  const rangedRecords = appState.records.filter(
    (r) => r.date >= dateRangeStart && r.date <= dateRangeEnd,
  );
  const rangedByType = allDrinkKeys.map((dt) => ({
    dt,
    amount: rangedRecords
      .filter((r) => r.type === "drink" && r.drinkType === dt)
      .reduce((s, r) => s + r.amount, 0),
  }));
  const rangedTotal = rangedByType.reduce((s, x) => s + x.amount, 0);

  const allByType = allDrinkKeys.map((dt) => ({
    dt,
    amount: appState.records
      .filter((r) => r.type === "drink" && r.drinkType === dt)
      .reduce((s, r) => s + r.amount, 0),
  }));
  const allTotal = allByType.reduce((s, x) => s + x.amount, 0);

  // Celebrate once when today's total first reaches the goal.
  useEffect(() => {
    if (!loaded) return;
    const prev = prevTodayTotalRef.current;
    prevTodayTotalRef.current = todayTotal;
    const fromLocalDrink = localDrinkChangeRef.current;
    localDrinkChangeRef.current = false;
    if (prev === null || todayGoal <= 0 || !fromLocalDrink) return;
    if (prev < todayGoal && todayTotal >= todayGoal) {
      setCelebrating(true);
      toast.success("Daily goal reached. Nice work!");
      const id = setTimeout(() => setCelebrating(false), 2800);
      return () => clearTimeout(id);
    }
  }, [todayTotal, todayGoal, loaded]);

  if (!loaded) {
    return (
      <div className="flex h-screen items-center justify-center bg-background font-sans">
        <div className="flex flex-col items-center gap-3">
          <span className="relative grid place-items-center w-16 h-16">
            <span className="hydraa-ripple" />
            <span
              className="hydraa-ripple"
              style={{ animationDelay: "1.2s" }}
            />
            <span className="relative grid place-items-center w-14 h-14 rounded-2xl bg-gradient-to-b from-water to-water-deep text-white shadow-pop">
              <Droplet className="w-7 h-7" />
            </span>
          </span>
          <p className="mt-3 pl-[0.3em] text-xl font-semibold tracking-[0.3em] text-foreground">
            HYDRAA
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={[
        "flex h-dvh overflow-x-auto overflow-y-hidden bg-background font-sans",
        loadingAction ? "pointer-events-none select-none" : "",
      ].join(" ")}
    >
      {loadingAction && (
        <div className="fixed left-0 top-0 z-[100] h-1 w-full bg-primary/20">
          <div
            className="h-full bg-primary transition-[width] duration-150 ease-out"
            style={{ width: `${loadingProgress}%` }}
          />
        </div>
      )}
      {autoBackupLoading && !loadingAction && (
        <div className="fixed left-0 top-0 z-[99] h-1 w-full bg-primary/15">
          <div
            className="h-full bg-primary transition-[width] duration-150 ease-out"
            style={{ width: `${autoBackupProgress}%` }}
          />
        </div>
      )}
      {/* ── SIDEBAR ── */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mode={mode}
        setMode={setMode}
      />

      {/* ── MAIN AREA ── */}
      <div className="flex-1 flex flex-col min-w-[320px] sm:min-w-0 overflow-hidden">
        {/* topBar */}
        <header className="shrink-0 bg-header-glass backdrop-blur-xl border-b border-border flex h-16 items-center justify-between px-3 sm:px-8 gap-2 sm:gap-3 relative z-10">
          {/* Greeting + date (desktop) */}
          <div className="hidden lg:block shrink-0 pr-4 mr-1 border-r border-border">
            <p className="text-sm font-semibold text-foreground leading-tight">
              {greetingForHour(new Date().getHours())}
            </p>
            <p className="text-xs text-muted-foreground leading-tight mt-0.5">
              {new Date().toLocaleDateString(undefined, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
          </div>
          {/* Snooze countdown widget */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {snoozeTimer ? (
              <div className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full bg-card border border-border shadow-card">
                <span className="relative grid place-items-center w-7 h-7 rounded-full bg-primary/15 shrink-0">
                  <Bell className="w-3.5 h-3.5 text-primary" />
                  <span className="hydraa-live-dot absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary" />
                </span>
                <span className="text-xs text-foreground hidden sm:inline">
                  Next reminder
                </span>
                <Num className="text-sm font-semibold text-foreground tabular-nums">
                  {countdown}
                </Num>
                {snoozeTimer.pausedRemaining !== null ? (
                  <button
                    onClick={handleResumeSnooze}
                    title="Resume snooze"
                    className="p-1.5 rounded-full hover:bg-muted transition-colors text-primary"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    onClick={handlePauseSnooze}
                    title="Pause snooze"
                    className="p-1.5 rounded-full hover:bg-muted transition-colors text-foreground"
                  >
                    <Pause className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={handleCancelSnooze}
                  title="Cancel snooze"
                  className="p-1.5 rounded-full hover:bg-muted transition-colors text-foreground"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="min-w-0">
                {appState.reminderEnabled && quietNow && (
                  <div className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full bg-card border border-border shadow-card">
                    <span className="grid place-items-center w-7 h-7 rounded-full bg-muted shrink-0">
                      <Moon className="w-3.5 h-3.5 text-muted-foreground" />
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Quiet until{" "}
                      <Num className="font-semibold text-foreground">
                        {appState.quietHoursEnd}
                      </Num>
                    </span>
                  </div>
                )}
                {appState.reminderEnabled && !quietNow && nextReminderCountdown && (
                  <div className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full bg-card border border-border shadow-card">
                    <span className="relative grid place-items-center w-7 h-7 rounded-full bg-primary/15 shrink-0">
                  <Bell className="w-3.5 h-3.5 text-primary" />
                  <span className="hydraa-live-dot absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary" />
                </span>
                    <span className="text-xs text-muted-foreground hidden sm:inline">
                      Next reminder:
                    </span>
                    <Num className="text-sm font-semibold text-foreground tabular-nums">
                      {nextReminderCountdown}
                    </Num>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0" ref={mobileActionsRef}>
            <SyncBadge
              status={syncStatus}
              pending={pendingCount}
              busy={loadingAction === "backup"}
              onClick={handleBackup}
            />
            <button
              onClick={() => setShowRecord(true)}
              className="flex items-center gap-1.5 px-3 sm:pl-3.5 sm:pr-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold shadow-card hover:brightness-110"
              title="Record drink"
            >
              <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Record Drink</span>
            </button>
            <div className="relative">
              <button
                onClick={() => setMobileActionsOpen((v) => !v)}
                className="p-2.5 rounded-full border border-border bg-card hover:bg-muted transition-colors"
                title="More actions"
                aria-haspopup="menu"
                aria-expanded={mobileActionsOpen}
              >
                <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
              </button>
              {mobileActionsOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 p-1.5 bg-popover border border-border rounded-2xl shadow-pop z-50 overflow-hidden hydraa-rise"
                >
                  <button
                    role="menuitem"
                    onClick={() => {
                      handleBackup();
                      setMobileActionsOpen(false);
                    }}
                    disabled={!!loadingAction}
                    className="w-full px-3 py-2.5 rounded-xl text-left text-sm text-foreground hover:bg-muted flex items-center gap-2.5 disabled:opacity-60"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {loadingAction === "backup" ? "Syncing..." : "Sync now"}
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => {
                      handleDownload();
                      setMobileActionsOpen(false);
                    }}
                    disabled={!!loadingAction}
                    className="w-full px-3 py-2.5 rounded-xl text-left text-sm text-foreground hover:bg-muted flex items-center gap-2.5 disabled:opacity-60"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {loadingAction === "export"
                      ? "Exporting..."
                      : dlFlash
                        ? "Exported ✓"
                        : "Export to Excel"}
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => {
                      playReminderSoundNow();
                      setShowReminder(true);
                      setMobileActionsOpen(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl text-left text-sm text-foreground hover:bg-muted flex items-center gap-2.5"
                  >
                    <Bell className="w-3.5 h-3.5" /> Preview reminder
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => {
                      setMode(mode === "dark" ? "light" : "dark");
                      setMobileActionsOpen(false);
                    }}
                    className="md:hidden w-full px-3 py-2.5 rounded-xl text-left text-sm text-foreground hover:bg-muted flex items-center gap-2.5"
                  >
                    {mode === "dark" ? (
                      <Sun className="w-3.5 h-3.5" />
                    ) : (
                      <Moon className="w-3.5 h-3.5" />
                    )}
                    {mode === "dark" ? "Light mode" : "Dark mode"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* scrollable content */}
        <main className="flex-1 overflow-y-auto px-3 pt-4 pb-28 sm:px-8 sm:pt-8 md:pb-8">
          <div className="mx-auto w-full max-w-6xl">
          {/* ─── DASHBOARD ─── */}
          {activeTab === "dashboard" && (
            <DashboardPage
              lastDrinkAny={lastDrinkAny}
              onRepeatLast={handleRepeatLast}
              onRecord={() => setShowRecord(true)}
              onQuickAdd={(ml) =>
                handleManualRecord({
                  drinkType: "water",
                  amount: ml,
                  timestamp: Date.now(),
                })
              }
              currentStreak={currentStreak}
              celebrating={celebrating}
              allDrinkKeys={allDrinkKeys}
              allDrinks={allDrinks}
              appState={appState}
              avgIntervalDailyData={avgIntervalDailyData}
              dailyData={dailyData}
              firstDrink={firstDrink}
              isDark={isDark}
              lastDrink={lastDrink}
              pct={pct}
              reminderRecs={reminderRecs}
              timeSinceLast={timeSinceLast}
              today={today}
              todayAvgConsumptionMinutes={todayAvgConsumptionMinutes}
              todayByType={todayByType}
              todayDrinks={todayDrinks}
              todayGoal={todayGoal}
              todayGoalPct={todayGoalPct}
              todayTotal={todayTotal}
            />
          )}

          {/* ─── HISTORY ─── */}
          {activeTab === "history" && (
            <HistoryPage
              goalForDate={(date: string) => getGoalForDate(appState, date)}
              allDrinkKeys={allDrinkKeys}
              allDrinks={allDrinks}
              dateRangeEnd={dateRangeEnd}
              dateRangePreset={dateRangePreset}
              dateRangeStart={dateRangeStart}
              deletingId={deletingId}
              expandedHistoryDates={expandedHistoryDates}
              handleDeleteRecord={handleDeleteRecord}
              handlePresetChange={handlePresetChange}
              handleRangeEndChange={handleRangeEndChange}
              handleRangeStartChange={handleRangeStartChange}
              isDark={isDark}
              rangedRecords={rangedRecords}
              setDeletingId={setDeletingId}
              setEditingRecord={setEditingRecord}
              setShowRecord={setShowRecord}
              today={today}
              toggleHistoryDate={toggleHistoryDate}
            />
          )}

          {/* ─── TRENDS ─── */}
          {activeTab === "trends" && (
            <TrendsPage
              currentStreak={currentStreak}
              bestStreak={bestStreak}
              state={appState}
              goalForDate={(date) => getGoalForDate(appState, date)}
              allDrinkKeys={allDrinkKeys}
              allDrinks={allDrinks}
              dateRangeEnd={dateRangeEnd}
              dateRangePreset={dateRangePreset}
              dateRangeStart={dateRangeStart}
              handlePresetChange={handlePresetChange}
              handleRangeEndChange={handleRangeEndChange}
              handleRangeStartChange={handleRangeStartChange}
              isDark={isDark}
              rangedByType={rangedByType}
              rangedRecords={rangedRecords}
              rangedTotal={rangedTotal}
              todayGoal={todayGoal}
              trendsAvgIntervalData={trendsAvgIntervalData}
              trendsChartData={trendsChartData}
              trendsUseDaily={trendsUseDaily}
            />
          )}

          {/* ─── SETTINGS ─── */}
          {activeTab === "settings" && (
            <SettingsPage
              state={appState}
              drinks={allDrinks}
              syncStatus={syncStatus}
              keyConfigured={keyConfigured}
              pendingCount={pendingCount}
              onSyncKeyChange={handleSyncKeyChange}
              onSyncNow={handleBackup}
              onExportJson={handleExportJson}
              onImportJson={handleImportJson}
              onTestReminder={() => {
                const s = appStateRef.current;
                const todayDate = todayStr();
                const todayTotalAmount = s.records
                  .filter((r) => r.date === todayDate && r.type === "drink")
                  .reduce((sum, r) => sum + r.amount, 0);
                const goal = getGoalForDate(s, todayDate);
                void fireNativeNotification(todayTotalAmount, goal, {
                  drinkAmount: s.notificationQuickDrinkAmount,
                  snoozeMinutes: s.notificationQuickSnoozeMinutes,
                });
                playReminderSoundNow();
                setShowReminder(true);
              }}
              onSave={handleSettingsSave}
              isSaving={loadingAction === "settings"}
            />
          )}
        </div>
        </main>
      </div>

      {/* ── MODALS ── */}
      {showRecord && (
        <RecordDrinkModal
          onSave={editingRecord ? handleUpdateRecord : handleManualRecord}
          onClose={() => {
            setShowRecord(false);
            setEditingRecord(null);
          }}
          drinks={allDrinks}
          drinkKeys={allDrinkKeys}
          amountPresets={appState.amountPresets}
          initialValues={
            editingRecord
              ? {
                  drinkType: editingRecord.drinkType,
                  amount: editingRecord.amount,
                  timestamp: editingRecord.timestamp,
                }
              : undefined
          }
        />
      )}
      {showReminder && (
        <ReminderModal
          onDrink={handleReminderDrink}
          onSnooze={handleSnooze}
          onSkip={handleSkip}
          snoozeDurations={appState.snoozeDurations}
          todayTotal={todayTotal}
          dailyGoal={todayGoal}
          amountPresets={appState.amountPresets}
        />
      )}

      {showOnboarding && (
        <OnboardingModal
          defaults={appState}
          onFinish={handleOnboardingFinish}
          onSkip={handleOnboardingSkip}
        />
      )}

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
      <Toaster
        position={isNarrow ? "top-center" : "bottom-right"}
        richColors
      />
    </div>
  );
}
