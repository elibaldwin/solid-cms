import { ASSET_TYPE, choicesFromOf, emptyValue, fieldsOf, isFileField, isImageField, isRef, isShown, itemOf, type AnyField, type CmsConfig, type ColorValue, type FolderRule, type Issue, type LinkValue, type NarrowRule, type PickRule, type PropPath, type RichTextDoc, type RichTextStyleOptions } from "@cms/core";
import { AddressInput } from "./AddressInput";
import { MultiChoice, SingleChoice } from "./Choices";
import { PickInput } from "./PickInput";
import { ColorInput } from "./ColorInput";
import { ImageInput } from "./ImageInput";
import { Button, Checkbox, Field, IconButton, Input, LineTextarea, NumberInput, Select, Textarea, useToast } from "@cms/ui";
import { dynamic } from "@solidjs/web";
import { GripVertical, Plus, X } from "@cms/ui/icons";
import { For, Loading, Match, Repeat, Show, Switch, createSignal, flush, lazy, createEffect, snapshot, untrack } from "solid-js";
import type { RichEditor } from "@cms/richtext";
import type { EditorApi } from "../api";
import { AssetPicker } from "../content/assets/AssetPicker";
import { extensionsOf } from "../extensions";
import { entryHref, fieldLabel } from "../shell/labels";
import { useEnv } from "../shell/env";
import { RefPicker } from "./RefPicker";
import { DateTimeInput } from "./DateTimeInput";
// The rich text editor brings ProseMirror with it, most of the editor's weight. It is fetched when a form first shows one.
const RichTextInput = lazy(() => import("./RichTextInput").then((module) => ({ default: module.RichTextInput })));

export interface FieldContext {
  config: CmsConfig;
  api: EditorApi;
  /** The rich text editor that is open on the canvas for the value at a path, if one is. Its toolbar is the input's. */
  rich?: (path: string) => RichEditor | undefined;
  /** Validation issues for the thing being edited, with paths relative to it ("items.0.title"). */
  issues: Issue[];
  /** The values of the whole thing being edited, for a field that depends on one elsewhere in it ("pageBanner.theme"). */
  values?: () => Readonly<Record<string, unknown>>;
}

interface Props {
  context: FieldContext;
  field: AnyField;
  /** What the field is called on screen. */
  label: string;
  /** Path of this value within the thing being edited, for matching issues. */
  path: string;
  value: unknown;
  /** Reports a new value at a path relative to this field. An empty path replaces the whole value. */
  onChange: (path: PropPath, value: unknown) => void;
  /** The values of the object this field is in, for choices and folders that depend on another field (INPUT-1, INPUT-4). */
  siblings?: (() => Readonly<Record<string, unknown>>) | undefined;
}

/** Another field's value: a sibling by its name, or one named with dots from the top of what is being edited. */
function otherValue(context: FieldContext, siblings: (() => Readonly<Record<string, unknown>>) | undefined, name: string): unknown {
  if (!name.includes(".")) return siblings?.()[name];
  let at: unknown = context.values?.();
  for (const step of name.split(".")) at = at && typeof at === "object" ? (at as Record<string, unknown>)[step] : undefined;
  return at;
}

/** The folder an image is chosen from, and the words its file name is narrowed by, from the fields they depend on (INPUT-3, INPUT-4). */
function imageScope(field: AnyField, valueOf: (name: string) => unknown): { under?: string; names?: string[]; narrowedBy?: string } {
  const options = field.options as { folder?: FolderRule; narrow?: NarrowRule };
  const folder = options.folder;
  const under = typeof folder === "string" ? folder : folder ? folder.folders[String(valueOf(folder.field) ?? "")] : undefined;
  const by = options.narrow ? valueOf(options.narrow.field) : undefined;
  const key = typeof by === "string" && by !== "" ? by : undefined;
  const names = key ? [...(options.narrow?.words?.[key] ?? [key.toLowerCase()])] : undefined;
  return { ...(under ? { under } : {}), ...(names ? { names, narrowedBy: key!.toLowerCase().replace(/_/g, " ") } : {}) };
}


function JsonInput(props: { value: unknown; onChange: (value: unknown) => void }) {
  const shown = (value: unknown) => (value === undefined ? "" : JSON.stringify(value, null, 2));
  // What is typed is kept as typed, valid or not: an edit that doesn't parse is said, never written over.
  const [text, setText] = createSignal(untrack(() => shown(props.value)));
  const [invalid, setInvalid] = createSignal(false);
  const says = (typed: string, json: string | undefined) => {
    try {
      return JSON.stringify(typed.trim() === "" ? undefined : JSON.parse(typed)) === json;
    } catch {
      return false;
    }
  };
  // A value set from elsewhere (an undo, a redo, a reload, a restored version) replaces the text, unless the text already
  // says it. Each of those puts the value in place whole, so it is followed as a whole, from a plain copy: nothing
  // subscribes to each of the thousands of values a chart's data may hold (WIDE-2).
  createEffect(
    () => (props.value === undefined ? undefined : JSON.stringify(snapshot(props.value))),
    (json) => {
      if (!says(untrack(text), json)) {
        setText(json === undefined ? "" : JSON.stringify(JSON.parse(json), null, 2));
        setInvalid(false);
      }
    },
  );
  return (
    <>
      <Textarea
        class="cms-mono"
        rows="4"
        spellcheck="false"
        invalid={invalid()}
        value={text()}
        onInput={(event) => setText(event.currentTarget.value)}
        onChange={(event) => {
          try {
            const typed = event.currentTarget.value;
            props.onChange(typed.trim() === "" ? undefined : JSON.parse(typed));
            setInvalid(false);
          } catch {
            setInvalid(true);
          }
        }}
      />
      <Show when={invalid()}>
        <p class="cms-field-error">Invalid JSON</p>
      </Show>
    </>
  );
}

function LinkInput(props: { context: FieldContext; label: string; value: LinkValue | undefined; onChange: (value: LinkValue) => void }) {
  const kind = () => props.value?.type ?? "external";
  // Pages built into the site with one address (ROUTE-2), by their labels.
  const builtIn = () => [...props.context.config.codePages.values()].filter((def) => !def.address.includes(":"));
  const choose = (next: string) => {
    if (next === "internal") props.onChange({ type: "internal", ref: "" });
    else if (next === "code") props.onChange({ type: "code", page: builtIn()[0]?.name ?? "" });
    else props.onChange({ type: "external", url: "" });
  };
  return (
    <div class="cms-link">
      <Select
        aria-label={`${props.label} type`}
        value={kind()}
        onChange={(event) => choose(event.currentTarget.value)}
        options={[
          { value: "external", label: "A web address" },
          { value: "internal", label: "A page of this site" },
          ...(builtIn().length > 0 || kind() === "code" ? [{ value: "code", label: "A page built into the site" }] : []),
        ]}
      />
      <Show when={props.value?.type === "code" ? props.value : undefined}>
        {(code) => (
          <Select
            aria-label={`${props.label} page`}
            value={code().page}
            onChange={(event) => props.onChange({ type: "code", page: event.currentTarget.value })}
            options={[...builtIn().map((def) => ({ value: def.name, label: def.label })), ...(builtIn().some((def) => def.name === code().page) ? [] : [{ value: code().page, label: "A page the site no longer has" }])]}
          />
        )}
      </Show>
      <Show
        when={props.value?.type === "code" ? undefined : props.value?.type === "internal" ? props.value : undefined}
        fallback={
          <AddressInput
            config={props.context.config}
            label={`${props.label} address`}
            placeholder="https://"
            value={props.value?.type === "external" ? props.value.url : ""}
            onChange={(url) => props.onChange({ type: "external", url })}
          />
        }
      >
        {(internal) => (
          <RefPicker
            config={props.context.config}
            api={props.context.api}
            label={`${props.label} page`}
            title="Choose a page"
            types={[...props.context.config.pages.keys()]}
            many={false}
            value={internal().ref ? [internal().ref] : []}
            onChange={([id]) => props.onChange({ type: "internal", ref: id ?? "" })}
          />
        )}
      </Show>
    </div>
  );
}

/**
 * A list item's own words, to title it by: an object's label, heading, title or name, else its first text field with
 * a value. A link in a header's links is "Local News", not "Links 4"; a scalar item, or an empty one, has none.
 */
function ownText(field: AnyField, value: unknown): string | undefined {
  const nested = fieldsOf(field);
  if (!nested || !value || typeof value !== "object") return undefined;
  const values = value as Record<string, unknown>;
  const texts = Object.keys(nested).filter((name) => nested[name]?.kind === "text");
  const first = ["label", "heading", "title", "name"].find((name) => texts.includes(name));
  for (const name of first ? [first, ...texts] : texts) {
    const text = values[name];
    if (typeof text === "string" && text.trim()) return text.trim();
  }
  return undefined;
}

/** A label with what belongs under it, for inputs that are groups of controls and so can't be the target of a <label>. */
function Group(props: { label: string; required: boolean | undefined; help: string | undefined; issue: string | undefined; kind: string; children: import("@solidjs/web").JSX.Element }) {
  return (
    <div class="cms-field" data-layout="stack" data-kind={props.kind}>
      <span class="cms-field-label" data-required={props.required ? "" : undefined}>
        {props.label}
      </span>
      {props.children}
      <Show when={props.issue}>
        <p class="cms-field-error" role="note">
          {props.issue}
        </p>
      </Show>
      <Show when={props.help}>
        <p class="cms-field-help">{props.help}</p>
      </Show>
    </div>
  );
}

/**
 * The rows of a list, each with a handle to move it by: dragged with a pointer, or with the arrow keys when the
 * handle has the focus. Rows are rendered by position, so typing in one doesn't re-create its input.
 */
function ListInput(props: { label: string; count: number; onMove: (from: number, to: number) => void; onRemove: (index: number) => void; onAdd: () => void; children: (index: number) => import("@solidjs/web").JSX.Element }) {
  let list: HTMLDivElement | undefined;
  // While a row is dragged: where it came from, and the gap it would be dropped into (0 is before the first row).
  const [drag, setDrag] = createSignal<{ from: number; gap: number } | null>(null);
  const rows = () => [...(list?.querySelectorAll<HTMLElement>(":scope > .cms-list-item") ?? [])];
  const gapAt = (y: number) => rows().filter((row) => row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2 < y).length;
  const finish = (commit: boolean) => {
    const now = drag();
    setDrag(null);
    if (!now || !commit) return;
    // Taking the row out shifts every gap after it down by one.
    const to = now.gap > now.from ? now.gap - 1 : now.gap;
    if (to !== now.from) move(now.from, to);
  };
  // A move is applied at once. Writes are otherwise held for a moment, and a second key pressed in that moment
  // would be worked out from the order as it was before the first.
  const move = (from: number, to: number) => {
    props.onMove(from, to);
    flush();
  };
  const step = (event: KeyboardEvent, index: number) => {
    const to = event.key === "ArrowUp" ? index - 1 : event.key === "ArrowDown" ? index + 1 : -1;
    if (to < 0 || to >= props.count) return;
    event.preventDefault();
    move(index, to);
    // The row keeps the focus as it moves: it is now the handle at the new position.
    rows()[to]?.querySelector<HTMLElement>(":scope > .cms-list-handle")?.focus();
  };
  return (
    <div
      class="cms-list-input"
      ref={(element) => {
        list = element;
      }}
    >
      <Repeat count={props.count}>
        {(index) => (
          <div
            class="cms-list-item"
            data-dragging={drag()?.from === index ? "" : undefined}
            data-drop={drag() && drag()!.gap === index ? "before" : drag() && drag()!.gap === props.count && index === props.count - 1 ? "after" : undefined}
          >
            <IconButton
              icon={GripVertical}
              size="sm"
              class="cms-list-handle"
              label={`Move ${props.label.toLowerCase()} ${index + 1}`}
              shortcut="↑ ↓"
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                setDrag({ from: index, gap: index });
              }}
              onPointerMove={(event) => {
                if (drag()) setDrag({ from: index, gap: gapAt(event.clientY) });
              }}
              onPointerUp={() => finish(true)}
              onPointerCancel={() => finish(false)}
              onKeyDown={(event) => step(event, index)}
            />
            {props.children(index)}
            <IconButton icon={X} size="sm" label={`Remove ${props.label.toLowerCase()} ${index + 1}`} onClick={() => props.onRemove(index)} />
          </div>
        )}
      </Repeat>
      <Button size="sm" icon={Plus} onClick={() => props.onAdd()}>
        Add to {props.label.toLowerCase()}
      </Button>
    </div>
  );
}

const plain = (list: readonly unknown[]): unknown[] => JSON.parse(JSON.stringify(list)) as unknown[];

// An id in another system with no plugin input for it is typed in as it is.
const SIMPLE = ["text", "number", "boolean", "select", "date", "datetime", "token", "json", "color", "external"];

/** The default input for a field, by its kind. Objects and lists recurse into their own fields. */
export function FieldInput(props: Props) {
  // An image's or file's address is checked on its own, and shown with the field (MEDIA-3).
  const media = () => isImageField(props.field) || isFileField(props.field);
  const found = () => props.context.issues.find((candidate) => candidate.path === props.path || (media() && candidate.path === `${props.path}.url`));
  const issue = () => found()?.message;
  const env = useEnv();
  // UNIQUE-1: the entry that already holds the value is named with a link to it.
  const said = () => {
    const other = found()?.entry;
    if (!other) return issue();
    return (
      <>
        is already used by <a {...env.router.link(entryHref(props.context.config, env.basePath, other.type, other.id))}>“{other.label}”</a>
      </>
    );
  };
  const set = (value: unknown) => props.onChange([], value);
  const valueOf = (name: string) => otherValue(props.context, props.siblings, name);
  const address = () => props.field.kind === "text" && props.field.options.address === true && !props.field.options.multiline;
  const pick = () => (fieldsOf(props.field) ? (props.field.options as { pick?: PickRule }).pick : undefined);
  const labelsOf = () => (props.field.options as { labels?: Readonly<Record<string, string>> }).labels;
  const choices = () => (props.field as unknown as { choices?: readonly string[] }).choices ?? [];
  const items = () => (Array.isArray(props.value) ? (props.value as unknown[]) : []);
  const toast = useToast();
  /** Takes an item out of the list, with a toast whose Undo puts it back where it was (UNDO-4). */
  const removeItem = (index: number) => {
    const next = plain(items());
    const [removed] = next.splice(index, 1);
    set(next);
    const label = props.label.toLowerCase();
    toast?.show({ title: `Removed ${label} ${index + 1}`, action: { label: "Undo", name: "Undo the removal", onSelect: () => putBack(index, removed) } });
  };
  const putBack = (index: number, item: unknown) => {
    const next = plain(items());
    next.splice(Math.min(index, next.length), 0, item);
    set(next);
  };
  const tokens = () => Object.keys(props.context.config.tokens).filter((name) => name.startsWith(`${(props.field as unknown as { group: string }).group}.`));
  // A plugin's input for this field, if one claims it: by kind, or by its own test.
  const custom = () =>
    extensionsOf(props.context.config).inputs.find((input) => (input.match ? input.match(props.field, props.label) : input.kind === props.field.kind));
  const Custom = dynamic(() => custom()?.component);
  const group = (children: import("@solidjs/web").JSX.Element) => (
    <Group label={props.label} required={props.field.options.required} help={props.field.options.help} issue={issue()} kind={props.field.kind}>
      {children}
    </Group>
  );

  return (
    // Marked with its path, so a list of problems can take the editor straight to it.
    <div class="cms-field-at" data-field-path={props.path}>
      <Switch fallback={group(<p class="cms-muted">This kind of field ({props.field.kind}) can't be edited here.</p>)}>
        <Match when={custom()}>
          {group(
            <Loading fallback={<p class="cms-muted">Loading…</p>}>
              <Custom config={props.context.config} field={props.field} label={props.label} value={props.value} onChange={set} issue={issue()} />
            </Loading>,
          )}
        </Match>
        <Match when={SIMPLE.includes(props.field.kind)}>
          <Field
            label={props.label}
            help={props.field.options.help}
            error={said()}
            required={props.field.options.required}
            // A yes-or-no is its box, then its label, with the help under the label.
            layout={props.field.kind === "boolean" ? "check" : undefined}
            class={`cms-field-${props.field.kind}`}
          >
            <Switch>
              <Match when={props.field.kind === "text" && props.field.options.multiline}>
                <Textarea rows="4" value={(props.value as string | undefined) ?? ""} placeholder={props.field.options.placeholder} onInput={(event) => set(event.currentTarget.value)} />
              </Match>
              <Match when={address()}>
                <AddressInput config={props.context.config} value={(props.value as string | undefined) ?? ""} placeholder="https://" onChange={set} />
              </Match>
              <Match when={props.field.kind === "select" && choicesFromOf(props.field)}>
                <SingleChoice context={props.context} field={props.field} label={props.label} value={props.value} valueOf={valueOf} onChange={set} />
              </Match>
              <Match when={props.field.kind === "text"}>
                <LineTextarea value={(props.value as string | undefined) ?? ""} placeholder={props.field.options.placeholder} onInput={set} />
              </Match>
              <Match when={props.field.kind === "external"}>
                <Input type="text" value={(props.value as string | undefined) ?? ""} onInput={(event) => set(event.currentTarget.value)} />
              </Match>
              <Match when={props.field.kind === "number"}>
                <NumberInput value={props.value as number | undefined} placeholder={props.field.options.placeholder} onChange={set} />
              </Match>
              <Match when={props.field.kind === "boolean"}>
                <Checkbox checked={props.value === true} onChange={(event) => set(event.currentTarget.checked)} />
              </Match>
              <Match when={props.field.kind === "select"}>
                <Select
                  value={(props.value as string | undefined) ?? ""}
                  onChange={(event) => set(event.currentTarget.value || undefined)}
                  options={[...(props.field.options.placeholder ? [{ value: "", label: props.field.options.placeholder }] : []), ...choices().map((choice) => ({ value: choice, label: labelsOf()?.[choice] ?? choice }))]}
                />
              </Match>
              <Match when={props.field.kind === "date"}>
                <Input type="date" value={(props.value as string | undefined) ?? ""} onInput={(event) => set(event.currentTarget.value || undefined)} />
              </Match>
              <Match when={props.field.kind === "datetime"}>
                <DateTimeInput value={props.value} zone={props.context.config.site?.timeZone} onChange={set} />
              </Match>
              <Match when={props.field.kind === "color"}>
                <ColorInput tokens={props.context.config.tokens} group={(props.field as unknown as { group: string }).group} value={props.value as ColorValue | undefined} onChange={set} />
              </Match>
              <Match when={props.field.kind === "token"}>
                <Select
                  value={(props.value as { token: string } | undefined)?.token ?? ""}
                  onChange={(event) => set(event.currentTarget.value ? { token: event.currentTarget.value } : undefined)}
                  options={[{ value: "", label: "None" }, ...tokens().map((name) => ({ value: name, label: name.replace(".", " / ") }))]}
                />
              </Match>
              <Match when={props.field.kind === "json"}>
                <JsonInput value={props.value} onChange={set} />
              </Match>
            </Switch>
          </Field>
        </Match>
        <Match when={props.field.kind === "richText"}>
          {group(
            <Loading fallback={<p class="cms-muted">Loading the editor…</p>}>
              <RichTextInput
                context={props.context}
                label={props.label}
                embeds={(props.field as AnyField & { embeds?: readonly string[] }).embeds ?? []}
                styles={(props.field as AnyField & { styles?: RichTextStyleOptions }).styles ?? {}}
                value={props.value as RichTextDoc | undefined}
                onChange={set}
                remote={props.context.rich?.(props.path)}
              />
            </Loading>,
          )}
        </Match>
        <Match when={props.field.kind === "link"}>{group(<LinkInput context={props.context} label={props.label} value={props.value as LinkValue | undefined} onChange={set} />)}</Match>
        <Match when={pick()}>
          {(rule) => group(<PickInput context={props.context} field={props.field} rule={rule()} label={props.label} value={props.value as Record<string, unknown> | undefined} onChange={set} />)}
        </Match>
        <Match when={isRef(props.field) && props.field.kind === "ref" && props.field.targets.length === 1 && props.field.target === ASSET_TYPE ? props.field : undefined}>
          {(asset) =>
            group(
              <AssetPicker
                api={props.context.api}
                label={props.label}
                value={props.value as string | undefined}
                accept={(asset() as { accept?: string }).accept}
                onChange={(id) => set(id)}
              />,
            )
          }
        </Match>
        <Match when={isRef(props.field) ? props.field : undefined}>
          {(ref) =>
            group(
              <RefPicker
                config={props.context.config}
                api={props.context.api}
                label={props.label}
                types={[...ref().targets]}
                many={ref().kind === "refs"}
                value={ref().kind === "refs" ? (items() as string[]) : props.value ? [props.value as string] : []}
                onChange={(ids) => set(ref().kind === "refs" ? ids : ids[0])}
              />,
            )
          }
        </Match>
        <Match when={props.field.kind === "multiSelect"}>
          {group(<MultiChoice context={props.context} field={props.field} label={props.label} value={props.value} valueOf={valueOf} onChange={set} />)}
        </Match>
        <Match when={isImageField(props.field) || isFileField(props.field)}>
          {group(
            <ImageInput
              context={props.context}
              label={props.label}
              file={isFileField(props.field)}
              accept={(fieldsOf(props.field)?.asset as { accept?: string } | undefined)?.accept}
              scope={imageScope(props.field, valueOf)}
              value={props.value as Parameters<typeof ImageInput>[0]["value"]}
              onChange={set}
            />,
          )}
        </Match>
        <Match when={fieldsOf(props.field)}>
          {(nested) =>
            group(
              <fieldset class="cms-group" aria-label={props.label}>
                <For each={Object.entries(nested())}>
                  {([name, field]) => (
                    // A field of an object can be shown on a condition on its siblings, as one at the top can.
                    <Show when={isShown(field.options.showIf, (props.value as Record<string, unknown> | undefined) ?? {})}>
                      <FieldInput
                        context={props.context}
                        field={field}
                        label={fieldLabel(name, field)}
                        path={`${props.path}.${name}`}
                        siblings={() => (props.value as Record<string, unknown> | undefined) ?? {}}
                        value={(props.value as Record<string, unknown> | undefined)?.[name]}
                        onChange={(path, value) =>
                          // Until the object exists, the first edit has to create it whole.
                          typeof props.value === "object" && props.value !== null ? props.onChange([name, ...path], value) : props.onChange([], { [name]: value })
                        }
                      />
                    </Show>
                  )}
                </For>
              </fieldset>,
            )
          }
        </Match>
        <Match when={itemOf(props.field)}>
          {(item) =>
            group(
              <ListInput
                label={props.label}
                count={items().length}
                // The list is replaced by plain copies. Handing a store its own objects back in another order shows the
                // new order on screen but leaves the old one underneath, which is what would be saved.
                onMove={(from, to) => {
                  const next = plain(items());
                  const [moved] = next.splice(from, 1);
                  next.splice(to, 0, moved);
                  set(next);
                }}
                onRemove={removeItem}
                onAdd={() => set([...plain(items()), emptyValue(item()) ?? null])}
              >
                {(index) => (
                  <FieldInput
                    context={props.context}
                    field={item()}
                    label={ownText(item(), items()[index]) ?? `${props.label} ${index + 1}`}
                    path={`${props.path}.${index}`}
                    value={items()[index]}
                    onChange={(path, value) => props.onChange([index, ...path], value)}
                  />
                )}
              </ListInput>,
            )
          }
        </Match>
      </Switch>
    </div>
  );
}
