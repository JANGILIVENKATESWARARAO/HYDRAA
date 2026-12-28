import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, AreaChart, Area, LineChart, Line } from "recharts";
import { Num } from "./primitives";
import { formatMinutesAsDuration, formatMlTick, niceCeil } from "../../lib/format";
import type { DrinkConfig, DrinkType, HydrationRecord } from "../../lib/types";

export function ChartTooltip({ active, payload, label, isDark, drinks }: any) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s: number, p: any) => s + (p.value || 0), 0);
  return (
    <div className="rounded-xl border border-border bg-popover shadow-pop px-3.5 py-3 text-xs min-w-[140px]">
      <p className="font-semibold text-foreground mb-2">{label}</p>
      {payload
        .filter((p: any) => p.value > 0)
        .map((p: any) => (
          <div
            key={p.dataKey}
            className="flex items-center justify-between gap-3 mb-1"
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              {(() => {
                const drinkType = p.dataKey as DrinkType;
                const markerColor = drinks[drinkType]
                  ? isDark
                    ? drinks[drinkType].colorDark
                    : drinks[drinkType].colorLight
                  : p.stroke || p.fill;
                return (
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: markerColor }}
                  />
                );
              })()}
              {drinks[p.dataKey as DrinkType]?.label ?? p.dataKey}
            </span>
            <Num className="text-foreground font-medium">{p.value}ml</Num>
          </div>
        ))}
      {total > 0 && payload.filter((p: any) => p.value > 0).length > 1 && (
        <div className="flex justify-between border-t border-border mt-1.5 pt-1.5">
          <span className="text-muted-foreground">Total</span>
          <Num className="text-foreground font-semibold">{total}ml</Num>
        </div>
      )}
    </div>
  );
}

// ── Stacked Area Chart — Dashboard 7-day view
export function DrinkAreaChart({
  data,
  drinkKeys,
  drinks,
  isDark,
  height = 210,
  goalLine,
}: {
  data: Record<string, any>[];
  drinkKeys: string[];
  drinks: Record<string, DrinkConfig>;
  isDark: boolean;
  height?: number;
  goalLine?: number;
}) {
  const tickColor = isDark ? "#7b879c" : "#7a8599";
  const gridColor = isDark ? "#ffffff12" : "#1e3a5f14";
  const hoverFill = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const activeDrinks = drinkKeys.filter((dt) => data.some((d) => d[dt] > 0));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart
        data={data}
        margin={{ top: 8, right: 4, bottom: 0, left: -16 }}
      >
        <defs key="chart-defs">
          {drinkKeys.map((dt) => {
            const color = isDark ? drinks[dt].colorDark : drinks[dt].colorLight;
            return (
              <linearGradient
                key={`grad-def-${dt}`}
                id={`grad-${dt}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={color} stopOpacity={0.55} />
                <stop offset="100%" stopColor={color} stopOpacity={0.04} />
              </linearGradient>
            );
          })}
        </defs>
        <CartesianGrid
          strokeDasharray="3 6"
          stroke={gridColor}
          vertical={false}
        />
        <XAxis
          dataKey="label"
          tick={{
            fill: tickColor,
            fontSize: 11,
            fontFamily: "Inter, sans-serif",
          }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{
            fill: tickColor,
            fontSize: 11,
            fontFamily: "Inter, sans-serif",
          }}
          axisLine={false}
          tickLine={false}
          width={60}
          tickFormatter={formatMlTick}
          allowDecimals={false}
          tickCount={5}
          domain={[
            0,
            (dataMax: number) =>
              niceCeil(Math.max(dataMax, goalLine ?? 0) * 1.1),
          ]}
        />
        <Tooltip
          content={<ChartTooltip isDark={isDark} drinks={drinks} />}
          cursor={{ fill: hoverFill }}
        />
        {goalLine && (
          <ReferenceLine
            y={goalLine}
            stroke={isDark ? "#7dd3fc" : "#0369a1"}
            strokeDasharray="4 3"
            strokeWidth={1.5}
            ifOverflow="visible"
            label={{
              value: "Goal",
              position: "insideTopRight",
              fill: isDark ? "#7dd3fc" : "#0369a1",
              fontSize: 11,
              fontWeight: 600,
            }}
          />
        )}
        {drinkKeys.map((dt) => {
          const color = isDark ? drinks[dt].colorDark : drinks[dt].colorLight;
          const isActive = activeDrinks.includes(dt);
          return (
            <Area
              key={`area-${dt}`}
              type="monotone"
              dataKey={dt}
              stackId="a"
              stroke={color}
              strokeWidth={isActive ? 1.5 : 0}
              fill={`url(#grad-${dt})`}
            />
          );
        })}
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ── Multi-line + independent fill area — Dashboard 7-day view
export function DrinkOverlayAreaChart({
  data,
  drinkKeys,
  drinks,
  isDark,
  height = 210,
  goalLine,
}: {
  data: Record<string, any>[];
  drinkKeys: string[];
  drinks: Record<string, DrinkConfig>;
  isDark: boolean;
  height?: number;
  goalLine?: number;
}) {
  const tickColor = isDark ? "#7b879c" : "#7a8599";
  const gridColor = isDark ? "#ffffff12" : "#1e3a5f14";
  const hoverFill = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const activeDrinks = drinkKeys.filter((dt) => data.some((d) => d[dt] > 0));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart
        data={data}
        margin={{ top: 8, right: 4, bottom: 0, left: -16 }}
      >
        <defs>
          {activeDrinks.map((dt) => {
            const color = isDark ? drinks[dt].colorDark : drinks[dt].colorLight;
            return (
              <linearGradient
                key={`overlay-grad-${dt}`}
                id={`overlay-grad-${dt}`}
                x1="0" y1="0" x2="0" y2="1"
              >
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0.03} />
              </linearGradient>
            );
          })}
        </defs>
        <CartesianGrid strokeDasharray="3 6" stroke={gridColor} vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: tickColor, fontSize: 11, fontFamily: "Inter, sans-serif" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: tickColor, fontSize: 11, fontFamily: "Inter, sans-serif" }}
          axisLine={false}
          tickLine={false}
          width={60}
          tickFormatter={formatMlTick}
          allowDecimals={false}
          tickCount={5}
          domain={[
            0,
            (dataMax: number) =>
              niceCeil(Math.max(dataMax, goalLine ?? 0) * 1.1),
          ]}
        />
        <Tooltip
          content={<ChartTooltip isDark={isDark} drinks={drinks} />}
          cursor={{ fill: hoverFill }}
        />
        {goalLine && (
          <ReferenceLine
            y={goalLine}
            stroke={isDark ? "#7dd3fc" : "#0369a1"}
            strokeDasharray="4 3"
            strokeWidth={1.5}
            ifOverflow="visible"
            label={{
              value: "Goal",
              position: "insideTopRight",
              fill: isDark ? "#7dd3fc" : "#0369a1",
              fontSize: 11,
              fontWeight: 600,
            }}
          />
        )}
        {/* no stackId — each area fills independently from zero */}
        {activeDrinks.map((dt) => {
          const color = isDark ? drinks[dt].colorDark : drinks[dt].colorLight;
          return (
            <Area
              key={`overlay-${dt}`}
              type="monotone"
              dataKey={dt}
              stroke={color}
              strokeWidth={2}
              fill={`url(#overlay-grad-${dt})`}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0, fill: color }}
            />
          );
        })}
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ── Grouped Bar Chart — Trends 7-day view
export function DrinkGroupedBarChart({
  data,
  drinkKeys,
  drinks,
  isDark,
  height = 220,
  goalLine,
}: {
  data: Record<string, any>[];
  drinkKeys: string[];
  drinks: Record<string, DrinkConfig>;
  isDark: boolean;
  height?: number;
  goalLine?: number;
}) {
  const tickColor = isDark ? "#7b879c" : "#7a8599";
  const gridColor = isDark ? "#ffffff12" : "#1e3a5f14";
  const hoverFill = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const activeDrinks = drinkKeys.filter((dt) => data.some((d) => d[dt] > 0));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        margin={{ top: 8, right: 4, bottom: 0, left: -16 }}
        barCategoryGap="30%"
        barGap={2}
      >
        <CartesianGrid
          strokeDasharray="3 6"
          stroke={gridColor}
          vertical={false}
        />
        <XAxis
          dataKey="label"
          tick={{
            fill: tickColor,
            fontSize: 11,
            fontFamily: "Inter, sans-serif",
          }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{
            fill: tickColor,
            fontSize: 11,
            fontFamily: "Inter, sans-serif",
          }}
          axisLine={false}
          tickLine={false}
          width={60}
          tickFormatter={formatMlTick}
          allowDecimals={false}
          tickCount={5}
          domain={[
            0,
            (dataMax: number) =>
              niceCeil(Math.max(dataMax, goalLine ?? 0) * 1.1),
          ]}
        />
        <Tooltip
          content={<ChartTooltip isDark={isDark} drinks={drinks} />}
          cursor={{
            fill: hoverFill,
          }}
        />
        {goalLine && (
          <ReferenceLine
            y={goalLine}
            stroke={isDark ? "#7dd3fc" : "#0369a1"}
            strokeDasharray="4 3"
            strokeWidth={1.5}
            ifOverflow="visible"
            label={{
              value: "Goal",
              position: "insideTopRight",
              fill: isDark ? "#7dd3fc" : "#0369a1",
              fontSize: 11,
              fontWeight: 600,
            }}
          />
        )}
        {activeDrinks.map((dt) => (
          <Bar
            key={`bar-${dt}`}
            dataKey={dt}
            fill={isDark ? drinks[dt].colorDark : drinks[dt].colorLight}
            radius={[6, 6, 2, 2]}
            maxBarSize={22}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

// ── Multi-Line Chart — Trends 6-month view
export function DrinkLineChart({
  data,
  drinkKeys,
  drinks,
  isDark,
  height = 220,
}: {
  data: Record<string, any>[];
  drinkKeys: string[];
  drinks: Record<string, DrinkConfig>;
  isDark: boolean;
  height?: number;
}) {
  const tickColor = isDark ? "#7b879c" : "#7a8599";
  const gridColor = isDark ? "#ffffff12" : "#1e3a5f14";
  const activeDrinks = drinkKeys.filter((dt) => data.some((d) => d[dt] > 0));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart
        data={data}
        margin={{ top: 8, right: 16, bottom: 0, left: -16 }}
      >
        <CartesianGrid
          strokeDasharray="3 6"
          stroke={gridColor}
          vertical={false}
        />
        <XAxis
          dataKey="label"
          tick={{
            fill: tickColor,
            fontSize: 11,
            fontFamily: "Inter, sans-serif",
          }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{
            fill: tickColor,
            fontSize: 11,
            fontFamily: "Inter, sans-serif",
          }}
          axisLine={false}
          tickLine={false}
          width={60}
          tickFormatter={formatMlTick}
          allowDecimals={false}
          tickCount={5}
        />
        <Tooltip content={<ChartTooltip isDark={isDark} drinks={drinks} />} />
        {activeDrinks.map((dt) => {
          const color = isDark ? drinks[dt].colorDark : drinks[dt].colorLight;
          return (
            <Line
              key={`line-${dt}`}
              type="monotone"
              dataKey={dt}
              stroke={color}
              strokeWidth={2}
              dot={{ fill: color, r: 3, strokeWidth: 0 }}
              activeDot={{ r: 5, strokeWidth: 0 }}
            />
          );
        })}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function DrinkLegend({
  data,
  drinkKeys,
  drinks,
  isDark,
}: {
  data: Record<string, any>[];
  drinkKeys: string[];
  drinks: Record<string, DrinkConfig>;
  isDark: boolean;
}) {
  const active = drinkKeys.filter((dt) => data.some((d) => d[dt] > 0));
  if (!active.length) return null;
  return (
    <div className="flex flex-wrap gap-x-3.5 gap-y-1.5">
      {active.map((dt) => (
        <div
          key={dt}
          className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{
              background: isDark ? drinks[dt].colorDark : drinks[dt].colorLight,
            }}
          />
          {drinks[dt].label}
        </div>
      ))}
    </div>
  );
}

export function AvgIntervalTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const value = payload[0]?.value as number | null;
  const count = payload[0]?.payload?.drinksCount as number;

  return (
    <div className="rounded-xl border border-border bg-popover shadow-pop px-3.5 py-3 text-xs min-w-[160px]">
      <p className="font-semibold text-foreground mb-1.5">{label}</p>
      <div className="flex items-center justify-between gap-3 mb-1">
        <span className="text-muted-foreground">Avg interval</span>
        <Num className="text-foreground font-semibold">
          {formatMinutesAsDuration(value)}
        </Num>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted-foreground">Drink entries</span>
        <Num className="text-foreground">{count ?? 0}</Num>
      </div>
    </div>
  );
}

export function AvgConsumptionIntervalChart({
  data,
  isDark,
  height = 220,
}: {
  data: Array<{
    date: string;
    label: string;
    avgMinutes: number | null;
    drinksCount: number;
  }>;
  isDark: boolean;
  height?: number;
}) {
  const tickColor = isDark ? "#7b879c" : "#7a8599";
  const gridColor = isDark ? "#ffffff12" : "#1e3a5f14";
  const lineColor = isDark ? "#7dd3fc" : "#0369a1";

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart
        data={data}
        margin={{ top: 8, right: 16, bottom: 0, left: -16 }}
      >
        <CartesianGrid
          strokeDasharray="3 6"
          stroke={gridColor}
          vertical={false}
        />
        <XAxis
          dataKey="label"
          tick={{
            fill: tickColor,
            fontSize: 11,
            fontFamily: "Inter, sans-serif",
          }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{
            fill: tickColor,
            fontSize: 11,
            fontFamily: "Inter, sans-serif",
          }}
          axisLine={false}
          tickLine={false}
          width={52}
          unit="m"
        />
        <Tooltip content={<AvgIntervalTooltip />} />
        <Line
          type="monotone"
          dataKey="avgMinutes"
          stroke={lineColor}
          strokeWidth={2.25}
          connectNulls={false}
          dot={{ fill: lineColor, r: 3, strokeWidth: 0 }}
          activeDot={{ r: 5, strokeWidth: 0 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ─── Date Range Filter ────────────────────────────────────────────────────────

/** Total drunk per hour of the day across the chosen records. */
export function DrinkHourlyChart({
  records,
  isDark,
}: {
  records: HydrationRecord[];
  isDark: boolean;
}) {
  const tickColor = isDark ? "#7d8aa0" : "#7a869a";
  const gridColor = isDark ? "#ffffff0f" : "#1e3a5f12";
  const barColor = isDark ? "#5cc8f5" : "#0b78c2";
  const totals = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    amount: 0,
  }));
  for (const r of records) {
    if (r.type !== "drink") continue;
    const hour = Number(String(r.time).slice(0, 2));
    if (hour >= 0 && hour < 24) totals[hour].amount += r.amount;
  }
  const peak = totals.reduce((a, b) => (b.amount > a.amount ? b : a));

  return (
    <div>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={totals} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="4 6" stroke={gridColor} vertical={false} />
          <XAxis
            dataKey="label"
            interval={2}
            tick={{ fill: tickColor, fontSize: 11, fontFamily: "Inter, sans-serif" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            width={60}
            tickFormatter={formatMlTick}
            allowDecimals={false}
            tickCount={4}
            domain={[0, (dataMax: number) => niceCeil(dataMax * 1.1)]}
            tick={{ fill: tickColor, fontSize: 11, fontFamily: "Inter, sans-serif" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: isDark ? "#ffffff0a" : "#0b78c20d" }}
            formatter={(value: number) => [`${value} ml`, "Drank"]}
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              fontSize: 12,
            }}
          />
          <Bar dataKey="amount" fill={barColor} radius={[6, 6, 2, 2]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
      {peak.amount > 0 && (
        <p className="text-xs text-muted-foreground mt-2">
          You drink most around <span className="font-medium text-foreground">{peak.label}</span>.
        </p>
      )}
    </div>
  );
}
