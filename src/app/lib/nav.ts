import { LayoutDashboard, ClipboardList, TrendingUp, Settings } from "lucide-react";
import type { TabKey } from "./types";

export const NAV_ITEMS: { key: TabKey; label: string; icon: any }[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "history", label: "History", icon: ClipboardList },
  { key: "trends", label: "Trends", icon: TrendingUp },
  { key: "settings", label: "Settings", icon: Settings },
];
