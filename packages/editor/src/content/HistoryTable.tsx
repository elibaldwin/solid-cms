import { Button, EmptyState } from "@cms/ui";
import { History } from "@cms/ui/icons";
import { For, Show } from "solid-js";
import type { LoadedEntry } from "../api";

type Version = LoadedEntry["versions"][number];

/** What each kind of version is called in the history (UNDO-2, UNDO-3). */
const kinds: Record<Version["kind"], string> = { published: "Published", discarded: "Discarded draft", replaced: "Replaced draft", imported: "Imported" };
const day = (iso: string) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
const when = (iso: string) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

interface Row {
  version?: number;
  at?: string;
  what: string;
  current: boolean;
  /** The version before it, to compare with. */
  before?: number;
  /** When what the import published was imported (HIST-3). */
  importedAt?: string;
}

type HistoryOf = { published: boolean; publishedAt?: string | null | undefined; versions: readonly Version[]; imported?: LoadedEntry["imported"] | null };

/**
 * The rows, newest first. The published version is always there (HIST-1): the last one published here, what the import
 * published once something replaced it (version 0, HIST-3), or, until then, a row of its own that no stored version
 * stands behind. An imported row is timed when its content last changed, which is "Last changed" too (SMALL-17).
 */
export function historyRows(entry: HistoryOf): Row[] {
  const lastPublished = entry.published ? entry.versions.findLastIndex((version) => version.kind === "published" || version.kind === "imported") : -1;
  const rows: Row[] = entry.versions.map((version, index) => ({
    version: version.version,
    at: version.createdAt,
    what: index === lastPublished ? (version.kind === "imported" ? "Current version · imported" : "Current version") : kinds[version.kind],
    current: index === lastPublished,
    ...(index > 0 ? { before: entry.versions[index - 1]!.version } : {}),
    ...(version.importedAt ? { importedAt: version.importedAt } : {}),
  }));
  if (entry.published && lastPublished < 0) {
    const at = entry.imported?.changedAt ?? entry.publishedAt;
    rows.push({ ...(at ? { at } : {}), what: "Current version · imported", current: true, ...(entry.imported ? { importedAt: entry.imported.importedAt } : {}) });
  }
  return rows.reverse();
}

/** HIST-2: the history as a table on the page: when, what kind, and the steps to see its changes or restore it. */
export function HistoryTable(props: { entry: HistoryOf; onChanges: (from: number, to: number) => void; onRestore: (version: number) => void }) {
  const rows = () => historyRows(props.entry);
  return (
    <Show when={rows().length > 0} fallback={<EmptyState icon={History} title="Not published yet" description="Each time it is published, the version is kept here." />}>
      <div class="cms-table-wrap">
        <table class="cms-table" data-fit="" aria-label="History">
          <thead>
            <tr>
              <th scope="col" data-fit="">
                When
              </th>
              <th scope="col" data-fill="">
                Version
              </th>
              <th scope="col" data-fit="">
                <span class="cms-sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <For each={rows()}>
              {(row) => (
                <tr data-current={row.current ? "" : undefined}>
                  <td data-fit="">{row.at ? <time datetime={row.at}>{when(row.at)}</time> : <span class="cms-muted">Unknown</span>}</td>
                  <td data-fill="">
                    {row.what}
                    <Show when={row.importedAt} fallback={<Show when={row.version !== undefined}><span class="cms-muted"> · version {row.version}</span></Show>}>
                      {(at) => <span class="cms-muted"> · imported {day(at())}</span>}
                    </Show>
                  </td>
                  <td data-fit="">
                    <span class="cms-row-actions">
                      <Show when={row.version !== undefined && row.before !== undefined}>
                        <Button size="sm" variant="ghost" aria-label={`See changes in version ${row.version}`} onClick={() => props.onChanges(row.before!, row.version!)}>
                          See changes
                        </Button>
                      </Show>
                      <Show when={row.version !== undefined && !row.current}>
                        <Button size="sm" variant="ghost" aria-label={`Restore version ${row.version}`} onClick={() => props.onRestore(row.version!)}>
                          Restore
                        </Button>
                      </Show>
                    </span>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    </Show>
  );
}
