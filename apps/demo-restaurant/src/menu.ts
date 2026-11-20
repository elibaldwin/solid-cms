import type { ImageAsset } from "@cms/solid/image";

export type Dietary = "vegetarian" | "vegan" | "gluten-free" | "dairy-free" | "nut-free";
export interface Dish {
  id: string;
  title: string;
  description?: string;
  price: number;
  dietary?: Dietary[];
  soldOut?: boolean;
  photo?: ImageAsset | null;
}
export interface MenuSection {
  id: string;
  title: string;
  note?: string;
  dishes?: Dish[];
}

export const DIETARY_LABELS: Record<Dietary, { short: string; long: string }> = {
  vegetarian: { short: "V", long: "Vegetarian" },
  vegan: { short: "VG", long: "Vegan" },
  "gluten-free": { short: "GF", long: "Gluten-free" },
  "dairy-free": { short: "DF", long: "Dairy-free" },
  "nut-free": { short: "NF", long: "Nut-free" },
};

/** Menu prices: whole dollars as "24", cents only when there are some ("3.50"). A course of a set menu has none. */
export const price = (value: number) => (value === 0 ? "" : Number.isInteger(value) ? String(value) : value.toFixed(2));
