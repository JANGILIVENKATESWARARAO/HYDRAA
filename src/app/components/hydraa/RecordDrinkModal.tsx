import { useState } from "react";
import { X } from "lucide-react";
import { DrinkTypeIcon, Num } from "./primitives";
import { DRINKS } from "../../lib/drinks";
import { toLocalISO } from "../../lib/format";
import type { DrinkConfig, DrinkType } from "../../lib/types";

export function RecordDrinkModal({
  onSave,
  onClose,
  drinks,
  drinkKeys,
  amountPresets,
  initialValues,
}: {
  onSave: (r: {
    drinkType: DrinkType;
    amount: number;
    timestamp: number;
  }) => void;
  onClose: () => void;
  drinks: Record<string, DrinkConfig>;
  drinkKeys: string[];
  amountPresets: number[];
  initialValues?: { drinkType: DrinkType; amount: number; timestamp: number };
}) {
  const isEditing = !!initialValues;
  const [drinkType, setDrinkType] = useState<DrinkType>(
    initialValues?.drinkType && drinks[initialValues.drinkType]
      ? initialValues.drinkType
      : "water",
  );
  const [preset, setPreset] = useState<number | null>(
    initialValues?.amount !== undefined &&
      amountPresets.includes(initialValues.amount)
      ? initialValues.amount
      : null,
  );
  const [custom, setCustom] = useState(
    initialValues?.amount !== undefined &&
      !amountPresets.includes(initialValues.amount)
      ? String(initialValues.amount)
      : "",
  );
  const [datetime, setDatetime] = useState(
    toLocalISO(initialValues?.timestamp ?? Date.now()),
  );

  const amount = preset ?? (custom ? parseInt(custom, 10) : null);
  const valid = amount && !isNaN(amount) && amount > 0;
  const d = drinks[drinkType] ?? DRINKS.water;

  function handleSave() {
    if (!valid) return;
    onSave({
      drinkType,
      amount: amount!,
      timestamp: new Date(datetime).getTime(),
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[oklch(0.14_0.03_250/0.5)] backdrop-blur-sm" />
      <div className="relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto bg-popover border border-border rounded-3xl shadow-pop z-10 hydraa-rise">
        {/* header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4">
          <h2 className="font-semibold text-foreground text-lg tracking-[-0.01em]">
            {isEditing ? "Edit Drink Record" : "Record a Drink"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 -mr-2 rounded-full hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="px-6 pb-6 pt-1 space-y-6">
          {/* drink type */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2.5">
              Drink Type
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {drinkKeys.map((dt) => {
                const selected = drinkType === dt;
                const drink = drinks[dt] ?? DRINKS.water;
                return (
                  <button
                    key={dt}
                    onClick={() => setDrinkType(dt)}
                    className="flex flex-col items-center gap-2 py-3.5 rounded-2xl border-[1.5px] transition-all hover:bg-muted/60"
                    style={{
                      borderColor: selected
                        ? drink.colorLight
                        : "var(--border)",
                      background: selected
                        ? drink.colorLight + "15"
                        : "transparent",
                    }}
                  >
                    <DrinkTypeIcon
                      iconName={drink.iconName}
                      className="w-5 h-5"
                      style={{
                        color: selected
                          ? drink.colorLight
                          : "var(--muted-foreground)",
                      }}
                    />
                    <span
                      className="text-xs font-medium"
                      style={{
                        color: selected
                          ? drink.colorLight
                          : "var(--muted-foreground)",
                      }}
                    >
                      {drink.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* amount */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2.5">
              Amount
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 mb-2.5">
              {amountPresets.map((ml) => {
                const selected = preset === ml;
                return (
                  <button
                    key={ml}
                    onClick={() => {
                      setPreset(ml);
                      setCustom("");
                    }}
                    className="flex flex-col items-center py-3 rounded-2xl border-[1.5px] transition-all hover:bg-muted/60"
                    style={{
                      borderColor: selected ? d.colorLight : "var(--border)",
                      background: selected
                        ? d.colorLight + "15"
                        : "transparent",
                    }}
                  >
                    <Num
                      className="font-semibold text-sm leading-none"
                      style={{
                        color: selected ? d.colorLight : "var(--foreground)",
                      }}
                    >
                      {ml}
                    </Num>
                    <span
                      className="text-xs mt-0.5"
                      style={{
                        color: selected
                          ? d.colorLight
                          : "var(--muted-foreground)",
                      }}
                    >
                      ml
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="Custom amount"
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value);
                  setPreset(null);
                }}
                className="flex-1 bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 transition-colors"
                style={{ fontFamily: "Inter, sans-serif" }}
              />
              <span className="text-sm text-muted-foreground shrink-0">ml</span>
            </div>
          </div>

          {/* date & time */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2.5">
              Date & Time
            </p>
            <input
              type="datetime-local"
              value={datetime}
              onChange={(e) => setDatetime(e.target.value)}
              className="w-full bg-input-background border border-border rounded-xl px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/30 transition-colors"
              style={{ fontFamily: "Inter, sans-serif" }}
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              You can backdate this entry
            </p>
          </div>

          {/* save */}
          <button
            onClick={handleSave}
            disabled={!valid}
            className="w-full py-3 rounded-2xl text-sm font-semibold text-white shadow-card transition-all hover:brightness-110 disabled:opacity-35 disabled:cursor-not-allowed"
            style={{ background: d.colorLight }}
          >
            {valid
              ? isEditing
                ? `Save Changes · ${amount} ml · ${d.label}`
                : `Record ${amount} ml · ${d.label}`
              : "Select an amount to continue"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Reminder Modal ───────────────────────────────────────────────────────────
