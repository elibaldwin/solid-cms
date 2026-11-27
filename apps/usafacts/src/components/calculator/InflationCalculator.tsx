import { editable } from "@cms/solid/edit";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import BigNumber from "../answer/BigNumber";

interface Month {
  year?: string;
  month?: string;
  cpiValue?: number;
}

interface ItemPrice {
  name?: string;
  year?: string;
  month?: string;
  cpi?: number;
}

interface Listed<T> {
  items?: T[];
  params?: Record<string, string>;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (month: string | undefined) => MONTHS[Number(month) - 1] ?? month ?? "";
const pad = (month: string | number) => String(month).padStart(2, "0");
const key = (year: string | undefined, month: string | undefined) => `${year}-${pad(month ?? "")}`;

const money = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "$2", "$157", "$1.57K", "$1.5M", as the live site sets a large number: whole dollars, or up to two decimals with a unit. */
function bigMoney(value: number): { value: string; unit?: string } {
  const units: [number, string][] = [
    [1e12, "T"],
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ];
  const whole = Math.abs(Math.round(value));
  const [size, unit] = units.find(([at]) => whole >= at) ?? [1, ""];
  return { value: `$${unit ? Number((whole / size).toFixed(2)) : whole}`, unit: unit || undefined };
}
const change = (from: number, to: number) => {
  const percent = ((to - from) / from) * 100;
  return `${percent >= 0 ? "+" : ""}${percent.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
};

/**
 * The inflation calculator (QUIET-4): what an amount of money in one month is worth in another, from the consumer
 * price index the import holds, and how the price of an item changed over the same months. It is a form the page
 * answers: the months and the item are read from its address by the queries in the page's statement, so it needs no
 * script. Without an address it shows 100 dollars over the last twenty years, as the live site does. The live site's
 * charts of the value over time and of the items are left out.
 */
export default function InflationCalculator(props: { title?: string; submitButtonText?: string; series?: unknown; endItems?: unknown; startItems?: unknown; id?: string }) {
  const id = createUniqueId();
  const series = createMemo(() => ((props.series as Listed<Month> | undefined)?.items ?? []).filter((each) => each.year && each.month && typeof each.cpiValue === "number" && each.cpiValue > 0));
  const params = () => (props.series as Listed<Month> | undefined)?.params ?? {};
  const byMonth = createMemo(() => new Map(series().map((each) => [key(each.year, each.month), each])));
  const years = createMemo(() => [...new Set(series().map((each) => each.year!))].reverse());
  const chosen = createMemo(() => {
    const all = series();
    const latest = all.at(-1);
    if (!latest) return undefined;
    const fallbackStart = byMonth().get(key(String(Number(latest.year) - 20), latest.month)) ?? all[0]!;
    const start = byMonth().get(key(params().fromYear, params().fromMonth)) ?? fallbackStart;
    const end = byMonth().get(key(params().toYear, params().toMonth)) ?? latest;
    const amount = Number(params().amount);
    return { start, end, amount: Number.isFinite(amount) && amount > 0 ? amount : 100 };
  });
  const value = () => {
    const at = chosen();
    return at ? (at.amount * at.end.cpiValue!) / at.start.cpiValue! : undefined;
  };
  // The items priced in the month the calculation ends at, or the latest one: those are the ones offered.
  const endItems = createMemo(() => {
    const rows = ((props.endItems as Listed<ItemPrice> | undefined)?.items ?? []).filter((row) => row.name && typeof row.cpi === "number");
    const first = rows[0];
    return first ? rows.filter((row) => row.year === first.year && row.month === first.month) : [];
  });
  const items = () => endItems().map((row) => row.name!).filter((name) => name.toLowerCase() !== "dollar").sort();
  const item = createMemo(() => {
    const name = params().item;
    const end = endItems().find((row) => row.name === name);
    const start = ((props.startItems as Listed<ItemPrice> | undefined)?.items ?? []).find((row) => row.name === name);
    return name && start?.cpi && end?.cpi ? { name, change: change(start.cpi, end.cpi) } : name ? { name } : undefined;
  });
  const dateSelect = (which: "from" | "to", at: Month) => (
    <span class="uf-calc-date">
      <select class="body-md" name={`${which}Month`} aria-label={which === "from" ? "Start month" : "End month"}>
        <For each={MONTHS}>
          {(name, index) => (
            <option value={pad(index() + 1)} selected={pad(index() + 1) === pad(at.month!)}>
              {name}
            </option>
          )}
        </For>
      </select>
      <select class="body-md" name={`${which}Year`} aria-label={which === "from" ? "Start year" : "End year"}>
        <For each={years()}>
          {(year) => (
            <option value={year} selected={year === at.year}>
              {year}
            </option>
          )}
        </For>
      </select>
    </span>
  );
  return (
    <section id={props.id} class="uf-calc" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} class="uf-calc-title display-2" data-cms-edit={editable("title")}>
        {props.title || "Inflation Calculator"}
      </h2>
      <Show when={chosen()} fallback={<p class="uf-note body-sm">The price data isn't available.</p>}>
        {(at) => (
          <>
            <form class="uf-calc-form" method="get">
              <label class="uf-calc-field body-sm">
                <span>Amount in dollars</span>
                <input class="body-md" type="number" name="amount" min="0.01" step="0.01" value={at().amount} required />
              </label>
              <span class="uf-calc-field body-sm">
                <span>From</span>
                {dateSelect("from", at().start)}
              </span>
              <span class="uf-calc-field body-sm">
                <span>To</span>
                {dateSelect("to", at().end)}
              </span>
              <label class="uf-calc-field body-sm">
                <span>Compare with the price of</span>
                <select class="body-md" name="item">
                  <option value="">Nothing else</option>
                  <For each={items()}>
                    {(name) => (
                      <option value={name} selected={name === params().item}>
                        {name}
                      </option>
                    )}
                  </For>
                </select>
              </label>
              <button type="submit" class="uf-btn" data-look="primary" data-cms-edit={editable("submitButtonText")}>
                {props.submitButtonText || "Submit"}
              </button>
            </form>
            <div class="uf-calc-result" aria-live="polite">
              <BigNumber context="The original value of" {...bigMoney(at().amount)} sentence={`in ${monthName(at().start.month)} ${at().start.year}`} />
              <BigNumber context="is worth" {...bigMoney(value()!)} sentence={`in ${monthName(at().end.month)} ${at().end.year}`} />
            </div>
            <p class="uf-calc-summary body-lg">
              ${money(at().amount)} in {monthName(at().start.month)} {at().start.year} buys what ${money(value()!)} buys in {monthName(at().end.month)} {at().end.year}: prices changed by {change(at().start.cpiValue!, at().end.cpiValue!)}.
            </p>
            <Show when={item()}>
              {(compared) => (
                <p class="uf-calc-summary body-lg">
                  <Show when={compared().change} fallback={`There's no price for ${compared().name} in both of those months.`}>
                    The price of {compared().name} changed by {compared().change} over the same months.
                  </Show>
                </p>
              )}
            </Show>
          </>
        )}
      </Show>
    </section>
  );
}
