import { For, Show } from "solid-js";

interface Dataset {
  dataset?: { name?: string; lastRetrieved?: string; agency?: { name?: string; url?: string }; source?: { name?: string } };
}

/** "Page sources" and "Methodology" under an answer page (SHELL-2): each agency once, with its sources and datasets. */
export default function PageSources(props: { datasets?: unknown; methodology?: string }) {
  const agencies = () => {
    const byAgency = new Map<string, { url?: string; sources: Set<string> }>();
    for (const entry of Array.isArray(props.datasets) ? (props.datasets as Dataset[]) : []) {
      const agency = entry?.dataset?.agency;
      if (!agency?.name) continue;
      const found = byAgency.get(agency.name) ?? { url: agency.url, sources: new Set<string>() };
      const source = entry.dataset?.source?.name ?? entry.dataset?.name;
      if (source) found.sources.add(source);
      byAgency.set(agency.name, found);
    }
    return [...byAgency].map(([name, each]) => ({ name, url: each.url, sources: [...each.sources] }));
  };
  return (
    <Show when={agencies().length > 0 || props.methodology}>
      <section class="uf-page-sources" aria-label="Sources and methodology">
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
            <p>
              USAFacts endeavors to share the most up-to-date information available. We sourced the data on this page directly from government agencies; however, the intervals at which agencies
              publish updated data vary.
            </p>
            <ul class="uf-agencies">
              <For each={agencies()}>
                {(agency) => (
                  <li>
                    <Show when={agency.url} fallback={<p class="uf-agency-name">{agency.name}</p>}>
                      <a class="uf-agency-name" href={agency.url} rel="noopener">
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
