import { COMPARISONS, CREATED_COLUMN, HAS_ALT_COLUMN, IN_USE_COLUMN, KIND_COLUMN, conditionsOf, isFilterGroup, PAGE_TYPE_COLUMN, PUBLISHED_COLUMN, STATUS_COLUMN, UPDATED_COLUMN, USED_BY_COLUMN, USES_COLUMN, USES_THROUGH_COLUMN, type CmsConfig, type Filter, type FilterCondition, type FilterOp, type ListColumn } from "@cms/core";
import { Button, Checkbox, Field, IconButton, Input, Popover, Select } from "@cms/ui";
import { ListFilter, Plus, X } from "@cms/ui/icons";
import { For, Show, createEffect, createSignal, createStore } from "solid-js";
import type { EditorApi } from "../api";
import { RefPicker } from "../fields/RefPicker";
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
  if (column.name === USES_COLUMN) return "Uses";
  if (column.name === USED_BY_COLUMN) return "Used by";
  if (column.name === USES_THROUGH_COLUMN) return "Uses something that uses";
  if (column.name === KIND_COLUMN) return "Kind of file";
  if (column.name === IN_USE_COLUMN) return "In use";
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

/** A condition in words: "Price is between 10 and 20". */
export function describe(context: FilterContext, condition: FilterCondition): string {
  const column = context.columns.find((each) => each.name === condition.column);
  if (!column) return condition.column;
  const head = `${columnLabel(context, column)} ${OPS[column.kind][condition.op] ?? condition.op}`;
  if (condition.op === "empty") return head;
  const value = condition.value;
  if (column.kind === "boolean") return `${head} ${value ? "yes" : "no"}`;
  if (column.kind === "choice") return `${head} ${(value as string[]).map((each) => choiceLabel(context, column, each)).join(", ")}`;
  if (column.kind === "relation") {
    // "Uses Travel", or "Uses any of Travel, Kitchen".
    nameEntries(context.api, value as string[]);
    const names = (value as string[]).map((id) => entryNames[id] ?? id);
    return `${columnLabel(context, column)} ${names.length > 1 ? "any of " : ""}${names.join(", ")}`;
  }
  if (column.kind === "reference") {
    nameEntries(context.api, value as string[]);
    return `${head} ${(value as string[]).map((id) => entryNames[id] ?? id).join(", ")}`;
  }
  if (column.kind === "text") return `${head} “${String(value)}”`;
  return condition.op === "between" ? `${head} ${String(value)} and ${String(condition.to)}` : `${head} ${String(value)}`;
}

/** Picks a comparison and a value for one column, in the inputs its kind needs. */
function ConditionForm(props: { context: FilterContext; column: ListColumn; initial?: FilterCondition; onApply: (condition: FilterCondition) => void }) {
  const kind = () => props.column.kind;
  // Each starts from the condition being changed, if there is one, and is then the person's to change.
  const [op, setOp] = createSignal<FilterOp>(() => props.initial?.op ?? COMPARISONS[props.column.kind][0]!);
  const [text, setText] = createSignal(() => (props.initial && !Array.isArray(props.initial.value) && props.initial.value !== undefined ? String(props.initial.value) : props.column.kind === "boolean" ? "true" : ""));
  const [to, setTo] = createSignal(() => (props.initial?.to !== undefined ? String(props.initial.to) : ""));
  const [chosen, setChosen] = createSignal<string[]>(() => (Array.isArray(props.initial?.value) ? [...(props.initial.value as string[])] : []));
  const scalar = (raw: string) => (kind() === "number" ? Number(raw) : kind() === "boolean" ? raw === "true" : raw);
  const condition = (): FilterCondition | undefined => {
    const column = props.column.name;
    if (op() === "empty") return { column, op: "empty" };
    if (kind() === "choice" || kind() === "reference" || kind() === "relation") return chosen().length > 0 ? { column, op: op(), value: chosen() } : undefined;
    if (text().trim() === "" || (kind() === "number" && !Number.isFinite(Number(text())))) return undefined;
    if (op() !== "between") return { column, op: op(), value: scalar(text()) as string | number | boolean };
    if (to().trim() === "" || (kind() === "number" && !Number.isFinite(Number(to())))) return undefined;
    return { column, op: op(), value: scalar(text()) as string | number, to: scalar(to()) as string | number };
  };
  const inputType = () => (kind() === "number" ? "number" : kind() === "date" ? "date" : "text");
  const label = () => columnLabel(props.context, props.column);
  return (
    <form
      class="cms-filter-form"
      onSubmit={(event) => {
        event.preventDefault();
        const made = condition();
        if (made) props.onApply(made);
      }}
    >
      <p class="cms-filter-form-title">{label()}</p>
      <Show when={COMPARISONS[kind()].length > 1}>
        <Select size="sm" aria-label="Comparison" value={op()} options={COMPARISONS[kind()].map((each) => ({ value: each, label: OPS[kind()][each]! }))} onChange={(event) => setOp(event.currentTarget.value as FilterOp)} />
      </Show>
      <Show when={op() !== "empty"}>
        <Show when={kind() === "boolean"}>
          <Select size="sm" aria-label={label()} value={text()} options={[{ value: "true", label: "Yes" }, { value: "false", label: "No" }]} onChange={(event) => setText(event.currentTarget.value)} />
        </Show>
        <Show when={kind() === "choice"}>
          <div class="cms-filter-choices" role="group" aria-label={label()}>
            <For each={props.column.choices ?? []}>
              {(choice) => (
                <Field label={choiceLabel(props.context, props.column, choice)} layout="check">
                  <Checkbox checked={chosen().includes(choice)} onChange={(event) => setChosen(event.currentTarget.checked ? [...chosen(), choice] : chosen().filter((each) => each !== choice))} />
                </Field>
              )}
            </For>
          </div>
        </Show>
        <Show when={kind() === "reference" || kind() === "relation"}>
          <RefPicker
            config={props.context.config}
            api={props.context.api}
            label={label()}
            types={[...(props.column.targets ?? [])]}
            many
            value={chosen()}
            onChange={setChosen}
            searchLabel={kind() === "relation" ? "Search all entries" : undefined}
          />
        </Show>
        <Show when={kind() === "text" || kind() === "number" || kind() === "date"}>
          <div class="cms-filter-values">
            <Input size="sm" type={inputType()} aria-label={op() === "between" ? `${label()}, from` : label()} value={text()} onInput={(event) => setText(event.currentTarget.value)} />
            <Show when={op() === "between"}>
              <span class="cms-muted">and</span>
              <Input size="sm" type={inputType()} aria-label={`${label()}, to`} value={to()} onInput={(event) => setTo(event.currentTarget.value)} />
            </Show>
          </div>
        </Show>
      </Show>
      <div class="cms-filter-form-actions">
        <Button size="sm" variant="primary" type="submit" disabled={!condition()}>
          Apply
        </Button>
      </div>
    </form>
  );
}

/** Choosing a column, then its condition. */
function NewCondition(props: { context: FilterContext; onApply: (condition: FilterCondition) => void; onGroup?: () => void }) {
  const [column, setColumn] = createSignal<ListColumn | null>(null);
  return (
    <Show
      when={column()}
      fallback={
        <div class="cms-filter-columns" role="group" aria-label="Filter by">
          <For each={props.context.columns}>
            {(each) => (
              <button type="button" class="cms-filter-column" onClick={() => setColumn(each)}>
                {columnLabel(props.context, each)}
              </button>
            )}
          </For>
          <Show when={props.onGroup}>
            {(group) => (
              <button type="button" class="cms-filter-column cms-filter-column-group" onClick={() => group()()}>
                A group of conditions where any may match
              </button>
            )}
          </Show>
        </div>
      }
    >
      {(picked) => <ConditionForm context={props.context} column={picked()} onApply={props.onApply} />}
    </Show>
  );
}

/** "Add filter": a column, then that kind's comparisons and an input. A group's first condition is asked for the same way. */
export function AddFilter(props: { context: FilterContext; filter: () => Filter; onChange: (filter: Filter) => void }) {
  const [grouping, setGrouping] = createSignal(false);
  const [open, setOpen] = createSignal(false);
  createEffect(open, (now) => {
    if (!now) setGrouping(false);
  });
  const add = (condition: FilterCondition) => {
    const filter = props.filter();
    props.onChange({ ...filter, items: [...filter.items, grouping() ? { match: "any", items: [condition] } : condition] });
    setOpen(false);
  };
  return (
    <Popover
      label={grouping() ? "Add a group" : "Add filter"}
      open={open()}
      onOpenChange={setOpen}
      trigger={(trigger) => (
        <Button variant="ghost" icon={ListFilter} {...trigger}>
          Add filter
        </Button>
      )}
    >
      <Show when={grouping()} fallback={<NewCondition context={props.context} onApply={add} onGroup={() => setGrouping(true)} />}>
        <div class="cms-filter-form">
          <p class="cms-muted">The group's first condition. Add more to it once it's made.</p>
          <NewCondition context={props.context} onApply={add} />
        </div>
      </Show>
    </Popover>
  );
}

/** One condition as a chip: its words open it to change, and × removes it. */
function Chip(props: { context: FilterContext; condition: FilterCondition; onChange: (condition: FilterCondition) => void; onRemove: () => void }) {
  const [open, setOpen] = createSignal(false);
  const column = () => props.context.columns.find((each) => each.name === props.condition.column)!;
  return (
    <span class="cms-filter-chip">
      <Popover
        label={`Change “${describe(props.context, props.condition)}”`}
        open={open()}
        onOpenChange={setOpen}
        trigger={(trigger) => (
          <button type="button" class="cms-filter-chip-text" {...trigger}>
            {describe(props.context, props.condition)}
          </button>
        )}
      >
        <ConditionForm
          context={props.context}
          column={column()}
          initial={props.condition}
          onApply={(condition) => {
            props.onChange(condition);
            setOpen(false);
          }}
        />
      </Popover>
      <IconButton size="sm" icon={X} label={`Remove “${describe(props.context, props.condition)}”`} onClick={() => props.onRemove()} />
    </span>
  );
}

const matchOptions = (inner: boolean) => [
  { value: "all", label: inner ? "All of" : "All of these" },
  { value: "any", label: inner ? "Any of" : "Any of these" },
];

/** The filter's conditions as chips, with "all of" or "any of" between them and a group one level down (FILTER-2). */
export function FilterChips(props: { context: FilterContext; filter: Filter; latest: () => Filter; onChange: (filter: Filter) => void }) {
  const items = () => props.filter.items;
  // A change is made to the filter as it is now, which may be ahead of the one drawn.
  const setItems = (change: (items: Filter["items"]) => Filter["items"]) => {
    const filter = props.latest();
    props.onChange({ ...filter, items: change(filter.items).filter((item) => !isFilterGroup(item) || item.items.length > 0) });
  };
  const replace = (index: number, item: (was: Filter["items"][number]) => Filter["items"][number]) => setItems((now) => now.map((each, at) => (at === index ? item(each) : each)));
  const remove = (index: number) => setItems((now) => now.filter((_, at) => at !== index));
  const inGroup = (was: Filter["items"][number]) => was as Filter;
  return (
    <Show when={items().length > 0}>
      <div class="cms-filters" role="group" aria-label="Filter">
        <Show when={items().length > 1}>
          <Select size="sm" aria-label="Match" value={props.filter.match} options={matchOptions(false)} onChange={(event) => props.onChange({ ...props.latest(), match: event.currentTarget.value as Filter["match"] })} />
        </Show>
        <For each={items()}>
          {(item, index) => (
            <Show
              when={isFilterGroup(item) ? item : undefined}
              fallback={<Chip context={props.context} condition={item as FilterCondition} onChange={(condition) => replace(index(), () => condition)} onRemove={() => remove(index())} />}
            >
              {(group) => (
                <span class="cms-filter-group" role="group" aria-label="Group">
                  <Select size="sm" aria-label="Group match" value={group().match} options={matchOptions(true)} onChange={(event) => {
                      const match = event.currentTarget.value as Filter["match"];
                      replace(index(), (was) => ({ ...inGroup(was), match }));
                    }}
                  />
                  <For each={group().items as FilterCondition[]}>
                    {(condition, inner) => (
                      <Chip
                        context={props.context}
                        condition={condition}
                        onChange={(changed) => {
                          const position = inner();
                          replace(index(), (was) => ({ ...inGroup(was), items: inGroup(was).items.map((each, at) => (at === position ? changed : each)) }));
                        }}
                        onRemove={() => {
                          const position = inner();
                          replace(index(), (was) => ({ ...inGroup(was), items: inGroup(was).items.filter((_, at) => at !== position) }));
                        }}
                      />
                    )}
                  </For>
                  <AddToGroup context={props.context} onApply={(condition) => replace(index(), (was) => ({ ...inGroup(was), items: [...inGroup(was).items, condition] }))} />
                  <IconButton size="sm" icon={X} label="Remove the group" onClick={() => remove(index())} />
                </span>
              )}
            </Show>
          )}
        </For>
        <Button size="sm" variant="ghost" onClick={() => props.onChange({ match: "all", items: [] })}>
          Clear
        </Button>
      </div>
    </Show>
  );
}

function AddToGroup(props: { context: FilterContext; onApply: (condition: FilterCondition) => void }) {
  const [open, setOpen] = createSignal(false);
  return (
    <Popover label="Add to the group" open={open()} onOpenChange={setOpen} trigger={(trigger) => <IconButton size="sm" icon={Plus} label="Add to the group" {...trigger} />}>
      <NewCondition
        context={props.context}
        onApply={(condition) => {
          props.onApply(condition);
          setOpen(false);
        }}
      />
    </Popover>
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
