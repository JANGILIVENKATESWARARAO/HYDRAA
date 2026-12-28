import { type CSSProperties } from "react";
import { DRINKS, DRINK_ICON_COMPONENTS, type DrinkIconName } from "../../lib/drinks";
import { normalizeDrinkIconName } from "../../lib/state";
import type { DrinkConfig, DrinkType } from "../../lib/types";

// ─── Shared primitives ────────────────────────────────────────────────────────

export function Num({
  children,
  className = "",
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span className={`tabular-nums ${className}`} style={style}>
      {children}
    </span>
  );
}

export function DrinkTypeIcon({
  iconName,
  className,
  style,
}: {
  iconName: DrinkIconName;
  className?: string;
  style?: CSSProperties;
}) {
  const Icon = DRINK_ICON_COMPONENTS[normalizeDrinkIconName(iconName)];
  return <Icon className={className} style={style} />;
}

export function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card border border-border rounded-3xl shadow-card overflow-hidden">
      {(title || subtitle) && (
        <div className="px-5 sm:px-6 py-5 border-b border-border">
          <p className="font-semibold text-foreground text-base tracking-[-0.01em]">
            {title}
          </p>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
          )}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="bg-card px-4 py-4 sm:px-5 sm:py-5 min-w-0">
      <p className="text-xs font-medium text-muted-foreground mb-3 truncate">
        {label}
      </p>
      <Num className="text-2xl sm:text-[28px] font-semibold tracking-[-0.025em] text-foreground block leading-none">
        {value}
      </Num>
      {sub && (
        <p className="text-xs text-muted-foreground mt-2 leading-snug">{sub}</p>
      )}
    </div>
  );
}

export function DrinkDot({
  type,
  isDark,
  drinks,
}: {
  type: DrinkType;
  isDark: boolean;
  drinks: Record<string, DrinkConfig>;
}) {
  const cfg = drinks[type] ?? DRINKS.water;
  return (
    <span
      className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
      style={{
        background: isDark ? cfg.colorDark : cfg.colorLight,
      }}
    />
  );
}
