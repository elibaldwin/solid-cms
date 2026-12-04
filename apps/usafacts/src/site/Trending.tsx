import { For } from "solid-js";
import { part } from "../measuring/fidelity";
import { Icon } from "../icons/Icon";

export const searchHref = (term: string) => `/search?query=${encodeURIComponent(term)}`;

/** The imported search examples' terms, each once, in their order: what search offers before the reader types. */
export function exampleTerms(examples: unknown): string[] {
  const items = ((examples as { items?: { searchTerms?: unknown }[] } | undefined)?.items ?? []).flatMap((item) => (Array.isArray(item.searchTerms) ? item.searchTerms : []));
  const terms = items.map((each) => (typeof each === "object" && each !== null && typeof (each as { searchTerm?: unknown }).searchTerm === "string" ? (each as { searchTerm: string }).searchTerm.trim() : "")).filter(Boolean);
  const seen = new Set<string>();
  return terms.filter((term) => !seen.has(term.toLowerCase()) && seen.add(term.toLowerCase()));
}

/**
 * The trending cards (SEARCH-1, SEARCH-3): four searches, cards from md up, rows on a phone. The live site's are the
 * pages its analytics service ranks; here they are the imported search examples' first terms, each a search. `wide`
 * keeps two to a row on a wide screen, as the search page has them; the dialog has four.
 */
export function Trending(props: { terms: readonly string[]; wide?: boolean }) {
  return (
    <section class="uf-trending" data-wide={props.wide ? "" : undefined} aria-label="Trending" {...part("trending")}>
      <h2 class="uf-trending-heading headlines-s md:body-sm">
        <Icon name="trending-16" />
        Trending
      </h2>
      <ul class="uf-trending-list">
        <For each={props.terms.slice(0, 4)}>
          {(term, at) => (
            <li class="uf-trending-item">
              <a href={searchHref(term)}>
                <span class="uf-trending-text">
                  <span class="uf-trending-rank headlines-s" aria-hidden="true">
                    {at() + 1}
                  </span>
                  <h3 class="uf-trending-title body-md">{term}</h3>
                </span>
                <span class="uf-trending-arrow" aria-hidden="true">
                  <Icon name="arrow-right-full" />
                </span>
              </a>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
