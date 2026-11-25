import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { publicHref } from "../../links";
import { part } from "../../fidelity";

/** An article's own sources, as it stores them: no references (SHELL-4). */
interface InlineSource {
  agencyName?: string;
  agencyLogo?: ImageAsset | { asset?: ImageAsset };
  sourceName?: string;
  datasetName?: string;
  url?: string;
}

interface Agency {
  name: string;
  url?: string;
  logo?: ImageAsset;
  sources: string[];
}

interface Dataset {
  dataset?: { name?: string; lastRetrieved?: string; agency?: { name?: string; url?: string }; source?: { name?: string } };
}

/** An image as an article's nested field gives it, `{ asset }`, or the asset itself. */
const logoOf = (value: InlineSource["agencyLogo"]): ImageAsset | undefined => {
  const asset = value && "asset" in value ? value.asset : (value as ImageAsset | undefined);
  return asset?.url ? asset : undefined;
};

/** Each agency once, with its sources: from an answer page's datasets, or an article's own list. */
function agenciesOf(datasets: unknown, sources: unknown): Agency[] {
  const byAgency = new Map<string, { url?: string; logo?: ImageAsset; sources: Set<string> }>();
  const add = (name: string | undefined, url: string | undefined, logo: ImageAsset | undefined, source: string | undefined) => {
    if (!name) return;
    const found = byAgency.get(name) ?? { url, logo, sources: new Set<string>() };
    if (source) found.sources.add(source);
    byAgency.set(name, found);
  };
  for (const entry of Array.isArray(datasets) ? (datasets as Dataset[]) : []) add(entry?.dataset?.agency?.name, entry?.dataset?.agency?.url, undefined, entry?.dataset?.source?.name ?? entry?.dataset?.name);
  for (const entry of Array.isArray(sources) ? (sources as InlineSource[]) : []) add(entry?.agencyName, entry?.url, logoOf(entry?.agencyLogo), entry?.sourceName);
  return [...byAgency].map(([name, each]) => ({ name, url: each.url, logo: each.logo, sources: [...each.sources] }));
}

/**
 * "Page sources" and "Methodology" under a page: each agency once, with its sources. An answer page's come from its
 * datasets (SHELL-2); an article's from its own list, without the paragraph about agencies (SHELL-4).
 */
export default function PageSources(props: { datasets?: unknown; sources?: unknown; methodology?: string; brief?: boolean }) {
  const agencies = () => agenciesOf(props.datasets, props.sources);
  return (
    <Show when={agencies().length > 0 || props.methodology}>
      <section class="uf-page-sources" aria-label="Sources and methodology" {...part("sources")}>
        <Show when={props.methodology}>
          <div class="uf-page-sources-part">
            <h2>Methodology</h2>
            <p>USAFacts standardizes data, in areas such as time and demographics, to make it easier to understand and compare.</p>
            <details>
              <summary>Methodology for this page</summary>
              <p>{props.methodology}</p>
            </details>
          </div>
        </Show>
        <Show when={agencies().length > 0}>
          <div class="uf-page-sources-part">
            <h2>Page sources</h2>
            <Show when={!props.brief}>
              <p>
              USAFacts endeavors to share the most up-to-date information available. We sourced the data on this page directly from government agencies; however, the intervals at which agencies
              publish updated data vary.
              </p>
            </Show>
            <ul class="uf-agencies">
              <For each={agencies()}>
                {(agency) => (
                  <li>
                    <Show when={agency.logo}>{(logo) => <Image asset={logo()} alt="" class="uf-agency-logo" sizes="7.5rem" />}</Show>
                    <Show when={agency.url} fallback={<p class="uf-agency-name">{agency.name}</p>}>
                      <a class="uf-agency-name" href={publicHref(agency.url)} rel="noopener">
                        {agency.name}
                      </a>
                    </Show>
                    <For each={agency.sources}>{(source) => <p class="uf-note">{source}</p>}</For>
                  </li>
                )}
              </For>
            </ul>
          </div>
        </Show>
      </section>
    </Show>
  );
}
