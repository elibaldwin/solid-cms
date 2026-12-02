import { COMPARISONS, CREATED_COLUMN, HAS_ALT_COLUMN, IN_USE_COLUMN, KIND_COLUMN, conditionsOf, isFilterGroup, PAGE_TYPE_COLUMN, PUBLISHED_COLUMN, STATUS_COLUMN, UPDATED_COLUMN, USED_BY_COLUMN, USES_COLUMN, type CmsConfig, type Filter, type FilterCondition, type FilterOp, type ListColumn } from "@cms/core";
import { Button, IconButton, Input, MultiSelect, Select } from "@cms/ui";
import { ListFilter, Plus, X } from "@cms/ui/icons";
import { For, Match, Show, Switch, createEffect, createSignal, createStore, flush, snapshot, untrack } from "solid-js";
import type { EditorApi } from "../api";
import { EntryPickerDialog } from "../fields/EntryPicker";
import { fieldLabel, typeLabel } from "../shell/labels";

const OPS: Record<ListColumn["kind"], Partial<Record<FilterOp, string>>> = {
  text: { contains: "contains", is: "is", startsWith: "starts with", empty: "is empty" },
  number: { is: "is", before: "is below", after: "is above", between: "is between", empty: "is empty" },
  date: { is: "is on", before: "is before", after: "is after", between: "is between", empty: "is empty" },
  boolean: { is: "is" },
  choice: { anyOf: "is any of" },
  reference: { anyOf: "is any of", empty: "is empty" },
  relation: { anyOf: "any of" },
};
const STATUS_LABELS: Record<string, string> = { draft: "Draft", published: "Published", changed: "Changed since published" };
const KIND_LABELS: Record<string, string> = { image: "Image", video: "Video", audio: "Audio", document: "Document", other: "Other" };

/** What a list's filter needs to name its columns and their values, and to pick entries for a reference. */
export interface FilterContext {
  config: CmsConfig;
  api: EditorApi;
  columns: readonly ListColumn[];
  /** The list of every page calls its path the address. */
  pages: boolean;
}

export function columnLabel(context: FilterContext, column: ListColumn): string {
  if (column.name === STATUS_COLUMN) return "Status";
  if (column.name === UPDATED_COLUMN) return "Last changed";
  if (column.name === PUBLISHED_COLUMN) return "Published on";
  if (column.name === PAGE_TYPE_COLUMN) return "Page type";
  if (column.name === USES_COLUMN) return "References";
  if (column.name === USED_BY_COLUMN) return "Referenced by";
  if (column.name === KIND_COLUMN) return "Kind of file";
  if (column.name === IN_USE_COLUMN) return "Referenced";
  if (column.name === HAS_ALT_COLUMN) return "Has alt text";
  if (column.name === CREATED_COLUMN) return "Added";
  if (context.pages && column.name === "path") return "Address";
  return fieldLabel(column.name, column.field!);
}

const choiceLabel = (context: FilterContext, column: ListColumn, value: string) =>
  column.name === STATUS_COLUMN ? (STATUS_LABELS[value] ?? value) : column.name === KIND_COLUMN ? (KIND_LABELS[value] ?? value) : column.name === PAGE_TYPE_COLUMN ? typeLabel(context.config, value) : value;

// The names of entries a reference condition picked, as they are looked up.
const [entryNames, setEntryNames] = createStore<Record<string, string>>({});
const asked = new Set<string>();
function nameEntries(api: EditorApi, ids: readonly string[]) {
  const missing = ids.filter((id) => !asked.has(id));
  if (missing.length === 0) return;
  for (const id of missing) asked.add(id);
  void api.summarizeEntries(missing).then((found) =>
    setEntryNames((draft) => {
      for (const entry of found) draft[entry.id] = entry.label;
    }),
  );
}

/** A condition in words: "Price is between 10 and 20", "Page type is Basic page", "Tags is any of: Data, Maps". */
export function describe(context: FilterContext, condition: FilterCondition): string {
  const column = context.columns.find((each) => each.name === condition.column);
  if (!column) return condition.column;
  const head = `${columnLabel(context, column)} ${OPS[column.kind][condition.op] ?? condition.op}`;
  if (condition.op === "empty") return head;
  const value = condition.value;
  if (column.kind === "boolean") return `${head} ${value ? "yes" : "no"}`;
  if (column.kind === "choice" || column.kind === "reference" || column.kind === "relation") {
    // One value "is" it, several are "any of" them (SMALL-8); a relation's name says the rest: "References Travel".
    if (column.kind !== "choice") nameEntries(context.api, value as string[]);
    const names = (value as string[]).map((each) => (column.kind === "choice" ? choiceLabel(context, column, each) : (entryNames[each] ?? each)));
    const verb = column.kind === "relation" ? (names.length > 1 ? " any of:" : "") : names.length > 1 ? " is any of:" : " is";
    return `${columnLabel(context, column)}${verb} ${names.join(", ")}`;
  }
  if (column.kind === "text") return `${head} “${String(value)}”`;
  return condition.op === "between" ? `${head} ${String(value)} and ${String(condition.to)}` : `${head} ${String(value)}`;
}

type Match = Filter["match"];
/** A condition as it is being set: its value may not be given yet, and then it isn't applied. */
interface Draft {
  key: string;
  column: string;
  op: FilterOp;
  text: string;
  to: string;
  chosen: string[];
}
interface DraftGroup {
  key: string;
  match: Match;
  items: Draft[];
}
type Item = Draft | DraftGroup;
const isGroup = (item: Item): item is DraftGroup => "items" in item;

let keys = 0;
const nextKey = () => `c${++keys}`;

function draftOf(condition: FilterCondition): Draft {
  const value = condition.value;
  return {
    key: nextKey(),
    column: condition.column,
    op: condition.op,
    text: value === undefined || Array.isArray(value) ? "" : String(value),
    to: condition.to === undefined ? "" : String(condition.to),
    chosen: Array.isArray(value) ? [...(value as string[])] : [],
  };
}

function blank(column: ListColumn): Draft {
  return { key: nextKey(), column: column.name, op: COMPARISONS[column.kind][0]!, text: column.kind === "boolean" ? "true" : "", to: "", chosen: [] };
}

/** The condition a draft makes, once it has what it needs. */
function made(context: FilterContext, draft: Draft): FilterCondition | undefined {
  const column = context.columns.find((each) => each.name === draft.column);
  if (!column) return undefined;
  const kind = column.kind;
  const scalar = (raw: string) => (kind === "number" ? Number(raw) : kind === "boolean" ? raw === "true" : raw);
  const name = draft.column;
  if (draft.op === "empty") return { column: name, op: "empty" };
  if (kind === "choice" || kind === "reference" || kind === "relation") return draft.chosen.length > 0 ? { column: name, op: draft.op, value: [...draft.chosen] } : undefined;
  if (draft.text.trim() === "" || (kind === "number" && !Number.isFinite(Number(draft.text)))) return undefined;
  if (draft.op !== "between") return { column: name, op: draft.op, value: scalar(draft.text) as string | number | boolean };
  if (draft.to.trim() === "" || (kind === "number" && !Number.isFinite(Number(draft.to)))) return undefined;
  return { column: name, op: draft.op, value: scalar(draft.text) as string | number, to: scalar(draft.to) as string | number };
}

/**
 * A list's filter as it is set where it stands (COND-1): each condition's column, comparison and value changed in place.
 * A condition is applied once it has its value; the address holds only those, written as before (COND-4).
 */
export interface FilterEditor {
  context: FilterContext;
  state: { match: Match; items: Item[] };
  /** Adds a condition, or a group with one, and moves focus to its column. */
  add(): void;
  addGroup(): void;
  addTo(group: string): void;
  change(key: string, change: (draft: Draft) => void): void;
  setMatch(match: Match, group?: string): void;
  remove(key: string): void;
  clear(): void;
  /** Where focus goes once a condition is added. */
  focusable(key: string, element: HTMLElement): void;
}

export function createFilterEditor(context: FilterContext, filter: () => Filter, onChange: (filter: Filter) => void): FilterEditor {
  const fromFilter = (given: Filter) => ({
    match: given.match,
    items: given.items.map((item): Item => (isFilterGroup(item) ? { key: nextKey(), match: item.match, items: (item.items as FilterCondition[]).map(draftOf) } : draftOf(item))),
  });
  const [state, setState] = createStore<{ match: Match; items: Item[] }>(fromFilter(untrack(filter)));
  const applied = (): Filter => {
    const items: (FilterCondition | Filter)[] = [];
    for (const item of snapshot(state).items) {
      if (!isGroup(item)) {
        const condition = made(context, item);
        if (condition) items.push(condition);
        continue;
      }
      const inner = item.items.flatMap((each) => made(context, each) ?? []);
      if (inner.length > 0) items.push({ match: item.match, items: inner });
    }
    return { match: state.match, items };
  };
  // What this sent to the address and hasn't come back yet: a filter that arrives and isn't one of these was set
  // elsewhere (a saved search, Back), and the conditions are drawn from it again.
  const sent: string[] = [];
  createEffect(
    () => JSON.stringify(filter()),
    (json) => {
      const at = sent.indexOf(json);
      if (at >= 0) {
        sent.splice(0, at + 1);
        return;
      }
      untrack(() => {
        if (json !== JSON.stringify(applied())) setState(() => fromFilter(JSON.parse(json) as Filter));
      });
    },
  );
  const commit = () => {
    // The change just made is staged until a flush: the filter sent is the one it makes.
    flush();
    const next = applied();
    const json = JSON.stringify(next);
    if (json === JSON.stringify(filter())) return;
    sent.push(json);
    onChange(next);
  };
  const elements = new Map<string, HTMLElement>();
  const focus = (key: string) => requestAnimationFrame(() => elements.get(key)?.focus());
  const find = (draft: { items: Item[] }, key: string): Draft | undefined => {
    for (const item of draft.items) {
      if (item.key === key && !isGroup(item)) return item;
      if (isGroup(item)) {
        const inner = item.items.find((each) => each.key === key);
        if (inner) return inner;
      }
    }
    return undefined;
  };
  const first = () => context.columns[0];
  return {
    context,
    state,
    add() {
      const column = first();
      if (!column) return;
      const draft = blank(column);
      setState((now) => void now.items.push(draft));
      commit();
      focus(draft.key);
    },
    addGroup() {
      const column = first();
      if (!column) return;
      const draft = blank(column);
      setState((now) => void now.items.push({ key: nextKey(), match: "any", items: [draft] }));
      commit();
      focus(draft.key);
    },
    addTo(group) {
      const column = first();
      if (!column) return;
      const draft = blank(column);
      setState((now) => {
        const found = now.items.find((item) => item.key === group);
        if (found && isGroup(found)) found.items.push(draft);
      });
      commit();
      focus(draft.key);
    },
    change(key, change) {
      setState((now) => {
        const found = find(now, key);
        if (found) change(found);
      });
      commit();
    },
    setMatch(match, group) {
      setState((now) => {
        if (group === undefined) now.match = match;
        else {
          const found = now.items.find((item) => item.key === group);
          if (found && isGroup(found)) found.match = match;
        }
      });
      commit();
    },
    remove(key) {
      setState((now) => {
        now.items = now.items
          .filter((item) => item.key !== key)
          .map((item) => (isGroup(item) ? { ...item, items: item.items.filter((each) => each.key !== key) } : item))
          .filter((item) => !isGroup(item) || item.items.length > 0);
      });
      commit();
    },
    clear() {
      setState((now) => {
        now.match = "all";
        now.items = [];
      });
      commit();
    },
    focusable(key, element) {
      elements.set(key, element);
    },
  };
}

/** "Add filter": the one way to start a filter (COND-1). */
export function AddFilter(props: { editor: FilterEditor }) {
  return (
    <Button variant="ghost" icon={ListFilter} onClick={() => props.editor.add()}>
      Add filter
    </Button>
  );
}

const names = (context: FilterContext, column: ListColumn, ids: readonly string[]) => {
  if (column.kind !== "choice") nameEntries(context.api, ids);
  return ids.map((each) => (column.kind === "choice" ? choiceLabel(context, column, each) : (entryNames[each] ?? each)));
};

/** A reference's value: what is chosen, and a button that opens the entry picker (COND-5). */
function EntriesValue(props: { context: FilterContext; column: ListColumn; label: string; value: readonly string[]; onChange: (ids: string[]) => void }) {
  const [open, setOpen] = createSignal(false);
  const chosen = () => names(props.context, props.column, props.value).join(", ");
  return (
    <>
      <Button size="sm" variant="secondary" class="cms-filter-value" aria-haspopup="dialog" aria-label={props.value.length > 0 ? `${props.label}: ${chosen()}. Change…` : `${props.label}: choose…`} onClick={() => setOpen(true)}>
        <span class="cms-truncate">{props.value.length > 0 ? chosen() : "Choose…"}</span>
      </Button>
      <EntryPickerDialog
        config={props.context.config}
        api={props.context.api}
        open={open()}
        title={`Filter by ${props.label.toLowerCase()}`}
        types={props.column.targets ?? []}
        many
        value={props.value}
        onClose={() => setOpen(false)}
        onChoose={props.onChange}
      />
    </>
  );
}

/** One condition, set where it stands: its column, its comparison, its value, and its own way to be removed. */
function ConditionRow(props: { editor: FilterEditor; draft: Draft; join: string }) {
  // One editor for the list's life: its context never changes.
  const context = untrack(() => props.editor.context);
  const key = untrack(() => props.draft.key);
  const column = () => context.columns.find((each) => each.name === props.draft.column);
  const change = (fn: (draft: Draft) => void) => props.editor.change(props.draft.key, fn);
  const condition = () => made(context, props.draft);
  const label = () => (column() ? columnLabel(context, column()!) : props.draft.column);
  const removeLabel = () => (condition() ? `Remove “${describe(context, condition()!)}”` : `Remove the ${label().toLowerCase()} filter`);
  const inputType = (kind: ListColumn["kind"]) => (kind === "number" ? "number" : kind === "date" ? "date" : "text");
  const commitText = (field: "text" | "to", value: string) => change((draft) => void (draft[field] = value));
  return (
    <div class="cms-filter-row" role="group" aria-label={condition() ? describe(context, condition()!) : `${label()} filter`} data-incomplete={condition() ? undefined : ""}>
      <span class="cms-filter-join cms-muted">{props.join}</span>
      <Show when={column()} fallback={<span class="cms-filter-gone">{props.draft.column}</span>}>
        {(known) => (
          <>
            <Select
              size="sm"
              aria-label="Column"
              ref={(element) => props.editor.focusable(key, element)}
              value={props.draft.column}
              options={context.columns.map((each) => ({ value: each.name, label: columnLabel(context, each) }))}
              onChange={(event) => {
                const next = context.columns.find((each) => each.name === event.currentTarget.value);
                if (next) change((draft) => Object.assign(draft, { ...blank(next), key: draft.key }));
              }}
            />
            <Show when={COMPARISONS[known().kind].length > 1} fallback={<span class="cms-filter-op cms-muted">{OPS[known().kind][props.draft.op]}</span>}>
              <Select
                size="sm"
                aria-label="Comparison"
                value={props.draft.op}
                options={COMPARISONS[known().kind].map((each) => ({ value: each, label: OPS[known().kind][each]! }))}
                onChange={(event) => change((draft) => void (draft.op = event.currentTarget.value as FilterOp))}
              />
            </Show>
            <Show when={props.draft.op !== "empty"}>
              <Switch>
                <Match when={known().kind === "boolean"}>
                  <Select size="sm" aria-label={label()} value={props.draft.text} options={[{ value: "true", label: "Yes" }, { value: "false", label: "No" }]} onChange={(event) => commitText("text", event.currentTarget.value)} />
                </Match>
                <Match when={known().kind === "choice"}>
                  <MultiSelect
                    label={label()}
                    options={(known().choices ?? []).map((choice) => ({ value: choice, label: choiceLabel(context, known(), choice) }))}
                    value={props.draft.chosen}
                    onChange={(chosen) => change((draft) => void (draft.chosen = [...chosen]))}
                    trigger={(trigger) => (
                      <Button size="sm" variant="secondary" class="cms-filter-value" {...trigger}>
                        <span class="cms-truncate">{props.draft.chosen.length > 0 ? names(context, known(), props.draft.chosen).join(", ") : "Choose…"}</span>
                      </Button>
                    )}
                  />
                </Match>
                <Match when={known().kind === "reference" || known().kind === "relation"}>
                  <EntriesValue context={context} column={known()} label={label()} value={props.draft.chosen} onChange={(chosen) => change((draft) => void (draft.chosen = [...chosen]))} />
                </Match>
                <Match when={true}>
                  <Input
                    size="sm"
                    type={inputType(known().kind)}
                    aria-label={props.draft.op === "between" ? `${label()}, from` : label()}
                    value={props.draft.text}
                    onChange={(event) => commitText("text", event.currentTarget.value)}
                    onKeyDown={(event) => event.key === "Enter" && commitText("text", event.currentTarget.value)}
                  />
                  <Show when={props.draft.op === "between"}>
                    <span class="cms-muted">and</span>
                    <Input
                      size="sm"
                      type={inputType(known().kind)}
                      aria-label={`${label()}, to`}
                      value={props.draft.to}
                      onChange={(event) => commitText("to", event.currentTarget.value)}
                      onKeyDown={(event) => event.key === "Enter" && commitText("to", event.currentTarget.value)}
                    />
                  </Show>
                </Match>
              </Switch>
            </Show>
          </>
        )}
      </Show>
      <IconButton size="sm" icon={X} label={removeLabel()} onClick={() => props.editor.remove(props.draft.key)} />
    </div>
  );
}

const matchOptions = (inner: boolean) => [
  { value: "all", label: inner ? "All of" : "All of these" },
  { value: "any", label: inner ? "Any of" : "Any of these" },
];
const joinWord = (match: Match) => (match === "any" ? "or" : "and");

/**
 * The filter's conditions where they are set (COND-1), "all of" or "any of" asked once there are two (COND-2), and
 * groups one level down, each with its own (COND-3, FILTER-2).
 */
export function FilterRows(props: { editor: FilterEditor }) {
  const state = untrack(() => props.editor.state);
  return (
    <Show when={state.items.length > 0}>
      <div class="cms-filters" role="group" aria-label="Filter">
        <Show when={state.items.length > 1}>
          <div class="cms-filter-match">
            <Select size="sm" aria-label="Match" value={state.match} options={matchOptions(false)} onChange={(event) => props.editor.setMatch(event.currentTarget.value as Match)} />
          </div>
        </Show>
        <For each={state.items}>
          {(item, index) => (
            <Show when={isGroup(item) ? item : undefined} fallback={<ConditionRow editor={props.editor} draft={item as Draft} join={index() === 0 ? "Where" : joinWord(state.match)} />}>
              {(group) => (
                <div class="cms-filter-group" role="group" aria-label="Group">
                  <div class="cms-filter-group-head">
                    <span class="cms-filter-join cms-muted">{index() === 0 ? "Where" : joinWord(state.match)}</span>
                    <Select size="sm" aria-label="Group match" value={group().match} options={matchOptions(true)} onChange={(event) => props.editor.setMatch(event.currentTarget.value as Match, group().key)} />
                    <span class="cms-muted">these</span>
                    <IconButton size="sm" icon={X} label="Remove the group" onClick={() => props.editor.remove(group().key)} />
                  </div>
                  <For each={group().items}>{(draft, inner) => <ConditionRow editor={props.editor} draft={draft} join={inner() === 0 ? "" : joinWord(group().match)} />}</For>
                  <div class="cms-filter-actions">
                    <Button size="sm" variant="ghost" icon={Plus} onClick={() => props.editor.addTo(group().key)}>
                      Add to group
                    </Button>
                  </div>
                </div>
              )}
            </Show>
          )}
        </For>
        <div class="cms-filter-actions">
          <Button size="sm" variant="ghost" icon={Plus} onClick={() => props.editor.addGroup()}>
            Add group
          </Button>
          <Button size="sm" variant="ghost" onClick={() => props.editor.clear()}>
            Clear
          </Button>
        </div>
      </div>
    </Show>
  );
}

/** The filter without its last condition (FILTER-8): a group's last, or the group, when that is last. */
export function withoutLast(filter: Filter): Filter {
  const last = filter.items.at(-1);
  if (last && isFilterGroup(last) && last.items.length > 1) return { ...filter, items: [...filter.items.slice(0, -1), { ...last, items: last.items.slice(0, -1) }] };
  return { ...filter, items: filter.items.slice(0, -1) };
}

/** The last condition, for saying which one would be removed. */
export const lastCondition = (filter: Filter): FilterCondition | undefined => conditionsOf(filter).at(-1);
