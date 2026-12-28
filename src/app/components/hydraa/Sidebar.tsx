import { useState, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Sun, Moon, Droplet } from "lucide-react";
import { NAV_ITEMS } from "../../lib/nav";
import type { TabKey, ThemeMode } from "../../lib/types";

export function Sidebar({
  activeTab,
  setActiveTab,
  mode,
  setMode,
}: {
  activeTab: TabKey;
  setActiveTab: (t: TabKey) => void;
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
}) {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < 768;
  });
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (themeRef.current && !themeRef.current.contains(e.target as Node))
        setThemeOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    function handleResize() {
      if (window.innerWidth < 768) {
        setCollapsed(true);
        setThemeOpen(false);
      }
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const THEME_OPTS: { key: ThemeMode; label: string; Icon: any }[] = [
    { key: "light", label: "Light", Icon: Sun },
    { key: "dark", label: "Dark", Icon: Moon },
  ];
  const CurrentIcon = mode === "light" ? Sun : Moon;

  const W = collapsed ? 68 : 232;

  return (
    <aside
      className="h-dvh hidden md:flex flex-col shrink-0 bg-sidebar border-r border-border overflow-hidden relative z-20"
      style={{
        width: W,
        transition: "width 0.22s cubic-bezier(0.4,0,0.2,1)",
        minWidth: W,
      }}
    >
      {/* Logo + collapse toggle */}
      <div
        className={[
          "flex items-center justify-between h-16",
          collapsed ? "px-1.5 gap-0.5" : "px-4",
        ].join(" ")}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <span className="grid place-items-center w-8 h-8 shrink-0 rounded-xl bg-gradient-to-b from-water to-water-deep text-white shadow-card">
            <Droplet className="w-4 h-4" />
          </span>
          {!collapsed && (
            <span className="font-semibold text-[15px] tracking-[0.24em] text-foreground whitespace-nowrap overflow-hidden">
              HYDRAA
            </span>
          )}
        </div>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="p-1.5 rounded-lg transition-colors shrink-0 text-muted-foreground hover:text-foreground hover:bg-muted"
          title={collapsed ? "Expand menu" : "Collapse menu"}
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 py-3 space-y-1 overflow-hidden">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              title={collapsed ? label : undefined}
              className={[
                "w-full flex items-center rounded-xl py-2.5 text-sm font-medium transition-colors duration-150 relative",
                collapsed ? "justify-center px-0" : "px-2.5",
                active
                  ? "bg-primary/12 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              ].join(" ")}
              style={{ gap: collapsed ? 0 : 10 }}
            >
              {active && !collapsed && (
                <span className="absolute -left-3 top-2 bottom-2 w-1 rounded-r-full bg-primary" />
              )}
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && (
                <span className="whitespace-nowrap overflow-hidden">
                  {label}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Theme selector */}
      <div className="px-3 py-4" ref={themeRef}>
        {collapsed ? (
          <div className="relative flex justify-center">
            <button
              onClick={() => setMode(mode === "light" ? "dark" : "light")}
              title={`Switch to ${mode === "light" ? "dark" : "light"} theme`}
              className="p-2.5 rounded-xl transition-colors text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <CurrentIcon className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-muted/70 border border-border">
              {THEME_OPTS.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  onClick={() => setMode(key)}
                  title={label}
                  className={[
                    "flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition-colors duration-150",
                    mode === key
                      ? "bg-card text-foreground shadow-card"
                      : "text-muted-foreground hover:text-foreground",
                  ].join(" ")}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
