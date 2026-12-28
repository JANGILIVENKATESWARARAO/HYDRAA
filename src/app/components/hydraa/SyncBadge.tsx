import { RefreshCw, KeyRound, CloudOff, Cloud } from "lucide-react";
import type { SyncStatus } from "../../lib/sync";

/** Small sync indicator in the top bar. Click to sync now. */
export function SyncBadge({
  status,
  pending,
  busy,
  onClick,
}: {
  status: SyncStatus;
  pending: number;
  busy: boolean;
  onClick: () => void;
}) {
  const syncing = busy || status === "syncing";
  const problem =
    status === "offline" || status === "outdated" || status === "unauthorized";
  const title = syncing
    ? "Syncing with Google Sheet..."
    : status === "unauthorized"
      ? "Sync key rejected. Check Settings > Data."
      : status === "outdated"
        ? "Save script needs updating. Changes are kept on this device."
        : status === "offline"
          ? `Offline. ${pending} change${pending === 1 ? "" : "s"} waiting to sync.`
          : pending > 0
            ? `${pending} change${pending === 1 ? "" : "s"} waiting to sync`
            : "All changes synced";
  const Icon = syncing
    ? RefreshCw
    : status === "unauthorized"
      ? KeyRound
      : problem
        ? CloudOff
        : Cloud;
  return (
    <button
      onClick={onClick}
      disabled={busy}
      title={title}
      aria-label={title}
      className={[
        "relative flex items-center gap-1.5 h-10 px-3 rounded-full border bg-card text-xs font-semibold transition-colors disabled:cursor-wait",
        problem
          ? "border-destructive/40 text-destructive hover:bg-destructive/10"
          : "border-border text-muted-foreground hover:bg-muted",
      ].join(" ")}
    >
      <Icon className={["w-4 h-4", syncing ? "animate-spin" : ""].join(" ")} />
      {pending > 0 && !syncing && (
        <span className="tabular-nums">{pending}</span>
      )}
    </button>
  );
}
