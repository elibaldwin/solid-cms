import type { CmsConfig } from "@cms/core";
import { Button, DataTable, Dialog, EmptyState, Icon, Input, Pager, Select, Skeleton, fullText, type TableColumn } from "@cms/ui";
import { Search } from "@cms/ui/icons";
import { Loading, Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import type { EditorApi, EntryChoice } from "../api";
import { PublicationBadge, shortTime } from "../content/Status";
import { PAGE_SIZES } from "../content/view";
import { useEnv } from "../shell/env";
import { navTypeOrder } from "../shell/frame";
import { typeLabel, typeListLabel } from "../shell/labels";

const SIZE_KEY = "list.size.$picker";
const TYPE_KEY = "picker.type";
const DEFAULT_SIZE = 25;
/** The type control's choice of every allowed type. */
const ALL = "";
/** How long typing rests before the server is asked. */
const TYPING_MS = 250;

/**
 * The entries of the allowed types in a table (CHOOSE-1): searched and paged on the server, one type at a time unless
 * the person chooses all of them (CHOOSE-2). With `many`, rows are ticked; otherwise a row's name chooses it.
 */
function ChoiceTable(props: { config: CmsConfig; api: EditorApi; types: readonly string[]; many: boolean; ticked: readonly string[]; onTick: (ids: string[]) => void; onPick: (id: string) => void }) {
  const env = useEnv();
  const order = createMemo(() => {
    const listed = navTypeOrder(props.config);
    const at = (name: string) => (listed.includes(name) ? listed.indexOf(name) : listed.length);
    return [...props.types].sort((a, b) => at(a) - at(b));
  });
  // The type last chosen where these types are offered, kept for the person.
  const typeKey = () => `${TYPE_KEY}.${[...props.types].sort().join(",")}`;
  const [type, setType] = createSignal(() => {
    const kept = env.preference(typeKey());
    return typeof kept === "string" && (kept === ALL || props.types.includes(kept)) && props.types.length > 1 ? kept : (order()[0] ?? ALL);
  });
  const [words, setWords] = createSignal("");
  const [query, setQuery] = createSignal("");
  const [page, setPage] = createSignal(1);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  const search = (now: string) => {
    clearTimeout(timer);
    setQuery(now);
    setPage(1);
  };
  const typed = (value: string) => {
    setWords(value);
    clearTimeout(timer);
    timer = setTimeout(() => search(value), TYPING_MS);
  };
  const size = () => {
    const kept = env.preference(SIZE_KEY);
    return typeof kept === "number" && PAGE_SIZES.includes(kept) ? kept : DEFAULT_SIZE;
  };
  const shown = () => (type() === ALL ? order() : [type()]);
  const result = createMemo(() => props.api.chooseEntries({ types: shown(), search: query(), page: page(), pageSize: size() }));
  const pagesOnly = () => shown().every((each) => props.config.pages.has(each));
  const kinds = () => (shown().length === 1 ? typeListLabel(props.config, shown()[0]!).toLowerCase() : "entries");
  const toggle = (row: EntryChoice) => props.onTick(props.ticked.includes(row.id) ? props.ticked.filter((id) => id !== row.id) : [...props.ticked, row.id]);
  const columns = createMemo((): TableColumn<EntryChoice>[] => [
    {
      id: "label",
      header: pagesOnly() ? "Title" : "Name",
      fill: true,
      cell: (row) => (
        <span class="cms-pick">
          <button type="button" class="cms-table-primary cms-truncate" ref={fullText()} onClick={() => (props.many ? toggle(row) : props.onPick(row.id))}>
            {row.label}
          </button>
          <Show when={row.detail !== undefined && row.detail !== row.path ? row.detail : undefined}>
            {(detail) => (
              <span class="cms-pick-detail cms-muted cms-truncate" ref={fullText()}>
                {detail()}
              </span>
            )}
          </Show>
        </span>
      ),
    },
    ...(shown().length > 1 ? [{ id: "type", header: "Type", cellClass: "cms-muted", cell: (row: EntryChoice) => typeLabel(props.config, row.type) }] : []),
    ...(pagesOnly()
      ? [
          {
            id: "path",
            header: "Address",
            capped: true,
            cellClass: "cms-mono cms-muted",
            cell: (row: EntryChoice) => (
              <span class="cms-truncate" ref={fullText()}>
                {row.path ?? ""}
              </span>
            ),
          },
        ]
      : []),
    { id: "updated", header: "Last changed", cell: (row, layout) => shortTime(row.updatedAt, layout.tight) },
    { id: "status", header: "Status", cell: (row, layout) => <PublicationBadge published={row.published} draft={row.draft} scheduled={row.scheduled} short={layout.tight} /> },
  ]);
  const ticks = () =>
    props.many
      ? {
          selection: {
            has: (id: string) => props.ticked.includes(id),
            toggle,
            page: (on: boolean) => {
              const ids = result().rows.map((row) => row.id);
              props.onTick(on ? [...props.ticked, ...ids.filter((id) => !props.ticked.includes(id))] : props.ticked.filter((id) => !ids.includes(id)));
            },
            rowLabel: (row: EntryChoice) => row.label,
            pageLabel: "Choose every entry shown",
          },
        }
      : {};

  return (
    <div class="cms-picker">
      <div class="cms-picker-tools">
        <Input
          type="search"
          autofocus
          aria-label={`Search ${kinds()}`}
          placeholder={pagesOnly() ? "Search by title or address" : "Search"}
          leading={<Icon icon={Search} size="sm" />}
          value={words()}
          onInput={(event) => typed(event.currentTarget.value)}
          onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), search(event.currentTarget.value))}
        />
        <Show when={props.types.length > 1}>
          <Select
            aria-label="Type"
            value={type()}
            options={[...order().map((each) => ({ value: each, label: typeListLabel(props.config, each) })), { value: ALL, label: "All types" }]}
            onChange={(event) => {
              const next = event.currentTarget.value;
              setType(next);
              setPage(1);
              env.setPreference(typeKey(), next);
            }}
          />
        </Show>
      </div>
      <Loading
        fallback={
          <div class="cms-table-wrap">
            <div class="cms-table-loading">
              <Skeleton lines={6} />
            </div>
          </div>
        }
      >
        <DataTable
          label={`${typeListLabel(props.config, shown()[0] ?? "")} to choose from`}
          columns={columns()}
          rows={result().rows}
          rowKey={(row) => row.id}
          {...ticks()}
          empty={<EmptyState icon={Search} title={query().trim() ? "Nothing matches" : `No ${kinds()} yet`} description={query().trim() ? "Try other words, or another type." : undefined} />}
          footer={
            <Pager
              page={page()}
              size={size()}
              total={result().total}
              onPage={setPage}
              onSize={(next) => {
                env.setPreference(SIZE_KEY, next);
                setPage(1);
              }}
            />
          }
        />
      </Loading>
    </div>
  );
}

/** Choosing an entry, or several, in a dialog with room (CHOOSE-1). */
export function EntryPickerDialog(props: {
  config: CmsConfig;
  api: EditorApi;
  open: boolean;
  title: string;
  types: readonly string[];
  many: boolean;
  value: readonly string[];
  onClose: () => void;
  onClosed?: () => void;
  onChoose: (ids: string[]) => void;
}) {
  const [ticked, setTicked] = createSignal<string[]>([]);
  // What is chosen is read where it is tracked: a field's value may be a store that makes its parts as they are read.
  createEffect(
    () => (props.open ? [...props.value] : null),
    (chosen) => {
      if (chosen) setTicked([...chosen]);
    },
  );
  const choose = (ids: string[]) => {
    props.onChoose(ids);
    props.onClose();
  };
  return (
    <Dialog
      open={props.open}
      onClose={() => props.onClose()}
      onClosed={() => props.onClosed?.()}
      title={props.title}
      size="xl"
      footer={
        props.many ? (
          <>
            <span class="cms-picker-count cms-muted" role="status">
              {ticked().length === 1 ? "1 chosen" : `${ticked().length} chosen`}
            </span>
            <Button variant="ghost" onClick={() => props.onClose()}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => choose(ticked())}>
              Choose
            </Button>
          </>
        ) : undefined
      }
    >
      <ChoiceTable config={props.config} api={props.api} types={props.types} many={props.many} ticked={ticked()} onTick={setTicked} onPick={(id) => choose([id])} />
    </Dialog>
  );
}
