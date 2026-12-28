import { NAV_ITEMS } from "../../lib/nav";
import type { TabKey } from "../../lib/types";

/** Phone navigation. Replaces the sidebar below the md breakpoint. */
export function BottomNav({
  activeTab,
  setActiveTab,
}: {
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
}) {
  return (
    <nav
      aria-label="Main"
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-header-glass backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 px-2 pt-1.5 pb-1.5">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              aria-current={active ? "page" : undefined}
              className={[
                "flex flex-col items-center gap-1 py-1.5 rounded-xl text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              <span
                className={[
                  "grid place-items-center h-7 w-12 rounded-full transition-colors",
                  active ? "bg-primary/14" : "",
                ].join(" ")}
              >
                <Icon className="w-[18px] h-[18px]" />
              </span>
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
