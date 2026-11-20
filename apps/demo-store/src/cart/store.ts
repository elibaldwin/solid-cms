import { createEffect, createSignal } from "solid-js";

/**
 * The basket, and the option each product page has chosen: state that several islands share. Islands are separate
 * roots and can't share a context (FINDINGS Q1), so it lives here, in a module every island imports, and in
 * localStorage so it outlives the page. It starts empty, as the server rendered it, and is read after hydration.
 */
export interface Line {
  /** The commerce platform's product id and the variant's key. */
  id: string;
  variant: string;
  title: string;
  path: string;
  price: number;
  quantity: number;
  image?: string;
}

const KEY = "fernhill-basket";
const [lines, setLines] = createSignal<Line[]>([]);
const [open, setOpen] = createSignal(false);
const [chosen, setChosen] = createSignal<Record<string, string>>({});
let loaded = false;

const save = (next: Line[]) => {
  setLines(next);
  localStorage.setItem(KEY, JSON.stringify(next));
};

export const basket = {
  lines,
  open,
  count: () => lines().reduce((total, line) => total + line.quantity, 0),
  total: () => Math.round(lines().reduce((total, line) => total + line.price * line.quantity, 0) * 100) / 100,
  /** Reads what this browser had in its basket. Call it from an effect, after hydration; it only reads once. */
  load() {
    if (loaded) return;
    loaded = true;
    try {
      const stored = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Line[];
      if (Array.isArray(stored)) setLines(stored);
    } catch {
      setLines([]);
    }
  },
  add(line: Omit<Line, "quantity">, quantity = 1) {
    const existing = lines().find((each) => each.id === line.id && each.variant === line.variant);
    save(existing ? lines().map((each) => (each === existing ? { ...each, quantity: each.quantity + quantity } : each)) : [...lines(), { ...line, quantity }]);
    setOpen(true);
  },
  setQuantity(id: string, variant: string, quantity: number) {
    save(quantity <= 0 ? lines().filter((each) => !(each.id === id && each.variant === variant)) : lines().map((each) => (each.id === id && each.variant === variant ? { ...each, quantity } : each)));
  },
  clear: () => save([]),
  setOpen,
  /** The variant chosen on a product's page, which the basket button adds. */
  chosen: (id: string) => chosen()[id],
  choose: (id: string, variant: string) => setChosen((current) => ({ ...current, [id]: variant })),
};

export const money = (value: number) => `$${value.toFixed(2)}`;

/**
 * Whether this island has hydrated. Islands hydrate one after another, and the first to load the basket would change
 * what the later ones see while they are still claiming the server's HTML. So each shows the server's empty basket
 * until it is itself in place, and the stored one from then on.
 */
export function useHydrated(): () => boolean {
  const [ready, setReady] = createSignal(false);
  createEffect(
    () => true,
    () => {
      basket.load();
      setReady(true);
    },
  );
  return ready;
}
