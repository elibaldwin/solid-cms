import { For, Show } from "solid-js";
import type { ProductTeaser } from "./product";
import ProductCard from "./ProductCard";

interface Page {
  items: ProductTeaser[];
  total: number;
  page: number;
  pages: number;
  params: Record<string, string>;
}

const ACTIVITIES = [
  { value: "", label: "All" },
  { value: "hiking", label: "Hiking" },
  { value: "camping", label: "Camping" },
  { value: "climbing", label: "Climbing" },
  { value: "everyday", label: "Everyday" },
];
const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "lightest", label: "Lightest" },
  { value: "name", label: "A to Z" },
];

/**
 * A collection's products, filtered by activity and sorted, a page at a time. The filter and the order are in the
 * address, so they work without a script, can be linked to, and are cached like any page.
 */
export default function CollectionGrid(props: { products: Page; class?: string; id?: string }) {
  const link = (change: Record<string, string>) => {
    // Empty values and the defaults are left out, so every list has one address.
    const kept = Object.entries({ ...props.products.params, ...change }).filter(([key, value]) => value && !(key === "sort" && value === "newest") && !(key === "page" && value === "1"));
    const text = new URLSearchParams(kept).toString();
    return text ? `?${text}` : "?";
  };
  const activity = () => props.products.params.activity ?? "";
  const sort = () => props.products.params.sort ?? "newest";
  return (
    <section id={props.id} class={["fern-collection", props.class]}>
      <div class="fern-filters">
        <nav aria-label="Filter by activity">
          <ul class="fern-chips">
            <For each={ACTIVITIES}>
              {(option) => (
                <li>
                  <a class="fern-chip" href={link({ activity: option.value, page: "" })} aria-current={activity() === option.value ? "true" : undefined}>
                    {option.label}
                  </a>
                </li>
              )}
            </For>
          </ul>
        </nav>
        <nav aria-label="Sort">
          <ul class="fern-chips">
            <For each={SORTS}>
              {(option) => (
                <li>
                  <a class="fern-chip" href={link({ sort: option.value, page: "" })} aria-current={sort() === option.value ? "true" : undefined}>
                    {option.label}
                  </a>
                </li>
              )}
            </For>
          </ul>
        </nav>
      </div>
      <p class="fern-muted" role="status">
        {props.products.total} {props.products.total === 1 ? "product" : "products"}
      </p>
      <ul class="fern-grid">
        <For each={props.products.items}>{(product) => <li><ProductCard product={product} /></li>}</For>
      </ul>
      <Show when={props.products.pages > 1}>
        <nav class="fern-pager" aria-label="More products">
          <Show when={props.products.page > 1}>
            <a rel="prev" href={link({ page: String(props.products.page - 1) })}>Previous</a>
          </Show>
          <span>{`Page ${props.products.page} of ${props.products.pages}`}</span>
          <Show when={props.products.page < props.products.pages}>
            <a rel="next" href={link({ page: String(props.products.page + 1) })}>Next</a>
          </Show>
        </nav>
      </Show>
    </section>
  );
}
