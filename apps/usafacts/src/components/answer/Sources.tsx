import { publicHref } from "../../links";
import { For, Show } from "solid-js";
import { Icon } from "../../icons/Icon";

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

/** Names in a sentence: "A", "A and B", "A, B and C". */
const listed = (names: string[]) => (names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/**
 * A chart's or a group of numbers' sources: one line, "Source: the agencies", and an arrow, as on the live site, which opens to
 * each source. The live site opens a dialog; here they open in place, with no script.
 */
export default function Sources(props: { sources: SourceEntry[] }) {
  const agencies = () => [...new Set(props.sources.map((source) => source.agencyName!))];
  return (
    <Show when={props.sources.length > 0}>
      <details class="uf-sources">
        <summary>
          Source: {listed(agencies())}
          <Icon name="arrow-right-full" class="uf-sources-arrow" />
        </summary>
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
                    <a href={publicHref(href())} rel="noopener">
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
