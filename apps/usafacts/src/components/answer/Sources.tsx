import { For, Show } from "solid-js";

export interface SourceEntry {
  agencyName?: string;
  sourceName?: string;
  sourceExplanation?: string;
  datasetName?: string;
  sourceDisplayUrl?: string;
  url?: string;
  urlDisplayText?: string;
  dateOfRetrieval?: string;
}

/** Each source once, by agency, source and dataset. */
export const uniqueSources = (value: unknown): SourceEntry[] => {
  const seen = new Set<string>();
  return (Array.isArray(value) ? (value as SourceEntry[]) : []).filter((entry) => {
    if (!entry?.agencyName) return false;
    const key = [entry.agencyName, entry.sourceName, entry.datasetName].join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/** A chart's or a group of numbers' sources. The live site lists them in a dialog; here they open in place, with no script. */
export default function Sources(props: { sources: SourceEntry[] }) {
  return (
    <Show when={props.sources.length > 0}>
      <details class="uf-sources">
        <summary>Sources</summary>
        <ul>
          <For each={props.sources}>
            {(source) => (
              <li>
                <p class="uf-sources-agency">{source.agencyName}</p>
                <Show when={source.sourceName}>
                  <p>{source.sourceName}</p>
                </Show>
                <Show when={source.datasetName}>
                  <p class="uf-sources-dataset">{source.datasetName}</p>
                </Show>
                <Show when={source.sourceExplanation}>
                  <p class="uf-note">{source.sourceExplanation}</p>
                </Show>
                <Show when={source.sourceDisplayUrl ?? source.url}>
                  {(href) => (
                    <a href={href()} rel="noopener">
                      {source.urlDisplayText || href()}
                    </a>
                  )}
                </Show>
                <Show when={source.dateOfRetrieval}>
                  <p class="uf-note">Retrieved {source.dateOfRetrieval}</p>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </details>
    </Show>
  );
}
