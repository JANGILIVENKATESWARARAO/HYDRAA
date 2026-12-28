import { Droplet, Milk, Coffee, CupSoda, Citrus } from "lucide-react";
import type { CustomDrink, DrinkConfig } from "./types";

export const DRINK_ICON_COMPONENTS = {
  droplet: Droplet,
  milk: Milk,
  caffeine: Coffee,
  "cup-soda": CupSoda,
  citrus: Citrus,
} as const;

export type DrinkIconName = keyof typeof DRINK_ICON_COMPONENTS;

export const DRINKS: Record<string, DrinkConfig> = {
  water: {
    label: "Water",
    iconName: "droplet",
    colorLight: "#0b78c2",
    colorDark: "#5cc8f5",
  },
  milk: {
    label: "Milk",
    iconName: "milk",
    colorLight: "#8a7f70",
    colorDark: "#e8dfd0",
  },
  caffeine: {
    label: "Caffeine",
    iconName: "caffeine",
    colorLight: "#0f8a5f",
    colorDark: "#5fd6a4",
  },
  soda: {
    label: "Soda",
    iconName: "cup-soda",
    colorLight: "#d1435b",
    colorDark: "#fb7c93",
  },
  juice: {
    label: "Juice",
    iconName: "citrus",
    colorLight: "#d97706",
    colorDark: "#fbbf5a",
  },
};
export const ML_PRESETS = [50, 100, 150, 200, 300];

export const DEFAULT_AMOUNT_PRESETS = ML_PRESETS;

/** Colour pairs offered for custom drinks (light mode, dark mode). */
export const CUSTOM_DRINK_COLORS: { light: string; dark: string }[] = [
  { light: "#7c3aed", dark: "#b89bfb" },
  { light: "#db2777", dark: "#f58bbd" },
  { light: "#0d9488", dark: "#5ed6c9" },
  { light: "#65a30d", dark: "#a7d96a" },
  { light: "#ea580c", dark: "#fb9d63" },
  { light: "#475569", dark: "#cbd5e1" },
];

export function getAllDrinks(
  customDrinks: CustomDrink[] | undefined,
): Record<string, DrinkConfig> {
  const all: Record<string, DrinkConfig> = { ...DRINKS };
  for (const drink of customDrinks ?? []) {
    if (!drink?.id || all[drink.id]) continue;
    all[drink.id] = {
      label: drink.label,
      iconName: drink.iconName,
      colorLight: drink.colorLight,
      colorDark: drink.colorDark,
    };
  }
  return all;
}

export function normalizeAmountPresets(value: unknown): number[] {
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  const parsed = list
    .map((v) => Math.round(Number(v)))
    .filter((n) => Number.isFinite(n) && n > 0 && n <= 2000);
  const unique = Array.from(new Set(parsed)).slice(0, 8);
  return unique.length ? unique : [...DEFAULT_AMOUNT_PRESETS];
}

export function slugifyDrinkId(label: string, taken: string[]): string {
  const base =
    label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "drink";
  let id = base;
  let n = 2;
  while (taken.includes(id)) id = `${base}-${n++}`;
  return id;
}
