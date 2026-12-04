import { publicHref, withScheme } from "../../shared/links";
import { createUniqueId, For, Show } from "solid-js";
import { Icon } from "../../icons/Icon";
import { Panel } from "../../shared/Panel";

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

/** The sources of one agency, each source once with its datasets (sources.utils.ts mergeDuplicateSources). */
function byAgency(sources: readonly SourceEntry[]) {
  const agencies = new Map<string, Map<string, { name: string; url?: string; explanation?: string; datasets: string[] }>>();
  for (const source of sources) {
    const agency = agencies.get(source.agencyName!) ?? agencies.set(source.agencyName!, new Map()).get(source.agencyName!)!;
    const name = source.sourceName ?? "";
    const entry = agency.get(name) ?? agency.set(name, { name, url: source.sourceDisplayUrl ?? source.url, explanation: source.sourceExplanation, datasets: [] }).get(name)!;
    const dataset = source.datasetName?.trim();
    if (dataset && !entry.datasets.includes(dataset)) entry.datasets.push(dataset);
  }
  return [...agencies].map(([name, entries]) => ({ name, sources: [...entries.values()] }));
}

function AgencyTitle(props: { name: string }) {
  return (
    <span class="uf-sources-field">
      <h3 class="display-4">Agency</h3>
      <p class="body-md">{props.name}</p>
    </span>
  );
}

function AgencySources(props: { sources: ReturnType<typeof byAgency>[number]["sources"] }) {
  return (
    <For each={props.sources}>
      {(source) => (
        <div class="uf-sources-entry">
          <div class="uf-sources-field">
            <h3 class="display-4">Source</h3>
            <Show when={source.url} fallback={<p class="body-md">{source.name}</p>}>
              {(href) => (
                <a class="body-md" href={publicHref(withScheme(href()))} target="_blank" rel="noopener noreferrer">
                  {source.name}
                </a>
              )}
            </Show>
          </div>
          <Show when={source.explanation}>
            <p class="uf-sources-explanation body-md">{source.explanation}</p>
          </Show>
          <Show when={source.datasets.length > 0}>
            <div class="uf-sources-field uf-sources-after">
              <h3 class="display-4">Details</h3>
              <Show when={source.datasets.length > 1} fallback={<p class="body-md">{source.datasets[0]}</p>}>
                <ul>
                  <For each={source.datasets}>{(dataset) => <li class="body-md">{dataset}</li>}</For>
                </ul>
              </Show>
            </div>
          </Show>
          <div class="uf-sources-field uf-sources-after uf-sources-last">
            <h3 class="display-4">Additional Contributors</h3>
            <p class="body-md">Data analysis and processing by USAFacts</p>
          </div>
        </div>
      )}
    </For>
  );
}

/**
 * A chart's, a group of numbers' or a table's sources (sources-modal.tsx): one line, "Source:" and the first agency,
 * that opens a panel from the right (the whole screen on a phone) with each agency's sources. With more than one
 * agency, each folds.
 */
export default function Sources(props: { sources: SourceEntry[] }) {
  const agencies = () => byAgency(props.sources);
  const more = () => (agencies().length === 2 ? ` and ${agencies()[1]!.name}` : agencies().length > 2 ? ` & ${agencies().length - 1} more` : "");
  const id = `uf-sources-${createUniqueId()}`;
  return (
    <Show when={props.sources.length > 0}>
      <button type="button" class="uf-sources cta-text" command="show-modal" commandfor={id} aria-label="open sources panel">
        <span class="uf-sources-line">
          Source: {agencies()[0]?.name}
          {more()}
          <Icon name="arrow-right-full" class="uf-sources-arrow" />
        </span>
      </button>
      <Panel id={id} side="right" phoneFull class="uf-sources-sheet" labelledby={`${id}-title`}>
        <div class="uf-sources-body">
          <h2 class="uf-sources-title display-3" id={`${id}-title`}>
            {agencies().length === 1 ? "Source" : "Sources"}
          </h2>
          <div class="uf-sources-agencies">
            <Show
              when={agencies().length > 1}
              fallback={
                <div class="uf-sources-agency">
                  <AgencyTitle name={agencies()[0]!.name} />
                  <div class="uf-sources-list">
                    <AgencySources sources={agencies()[0]!.sources} />
                  </div>
                </div>
              }
            >
              <For each={agencies()}>
                {(agency) => (
                  <details class="uf-sources-fold">
                    <summary>
                      <AgencyTitle name={agency.name} />
                      <Icon name="arrow-down-inline" class="uf-sources-chevron" />
                    </summary>
                    <AgencySources sources={agency.sources} />
                  </details>
                )}
              </For>
            </Show>
          </div>
        </div>
      </Panel>
    </Show>
  );
}

/**
 * The sources in one line, as live's interactive charts give them (sources-inline.tsx): "Source:" and the agencies, the
 * first two named, each a link to the agency where it has an address.
 */
export function SourcesInline(props: { sources: readonly SourceEntry[] }) {
  const agencies = () => {
    const seen = new Map<string, string | undefined>();
    for (const source of props.sources) if (source.agencyName && !seen.has(source.agencyName)) seen.set(source.agencyName, source.url?.trim() || undefined);
    return [...seen].map(([name, url]) => ({ name, url }));
  };
  const named = (agency: { name: string; url?: string }) =>
    agency.url ? (
      <a class="uf-sources-inline-link" href={publicHref(withScheme(agency.url))} target="_blank" rel="noopener noreferrer">
        {agency.name}
      </a>
    ) : (
      <span>{agency.name}</span>
    );
  return (
    <Show when={agencies().length > 0}>
      <p class="uf-sources-inline body-md">
        Source: {named(agencies()[0]!)}
        <Show when={agencies().length === 2}> and {named(agencies()[1]!)}</Show>
        <Show when={agencies().length > 2}>{` and ${agencies().length - 1} others`}</Show>
      </p>
    </Show>
  );
}
