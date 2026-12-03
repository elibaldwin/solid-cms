import { fixedOf, isQuery, isShown, type AnyField, type FieldMap, type PropPath } from "@cms/core";
import { FixedValue, tooltip } from "@cms/ui";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { FieldInput, type FieldContext } from "../fields/FieldInput";
import { fieldLabel, typeLabel } from "../shell/labels";

/**
 * Fields in the order declared: those in no group first, then each group under its heading, in the order the groups
 * first appear. A group has no visible end, so a field outside it never comes after one.
 */
export function groupFields(fields: FieldMap): { group: string | undefined; entries: [string, AnyField][] }[] {
  const loose: [string, AnyField][] = [];
  const groups: { group: string; entries: [string, AnyField][] }[] = [];
  for (const entry of Object.entries(fields)) {
    const group = entry[1].options.group;
    if (group === undefined) loose.push(entry);
    else (groups.find((each) => each.group === group) ?? groups[groups.push({ group, entries: [] }) - 1]!).entries.push(entry);
  }
  return [...(loose.length > 0 ? [{ group: undefined, entries: loose }] : []), ...groups];
}

/** A fixed field's value as text: a list one after another, nothing as nothing. */
const fixedText = (value: unknown): string | undefined =>
  value === undefined || value === null || value === "" ? undefined : Array.isArray(value) ? value.map(fixedText).filter(Boolean).join(", ") || undefined : typeof value === "object" ? JSON.stringify(value) : String(value);

const ONCE_NOTE = "Can't be changed once the entry is made.";

/** Inputs for a set of fields, generated from their schema. Used for a block's props, a page's own fields and entry forms. */
export function PropsPanel(props: {
  context: FieldContext;
  fields: FieldMap;
  values: Record<string, unknown>;
  onChange: (path: PropPath, value: unknown) => void;
  /** For a block inside a fragment: which of its props are parameters, and how to reach one's entry in the Fragment tab. */
  params?: { has: (name: string) => boolean; open: (name: string) => void };
  /** What goes right after a field's input: a plugin's action on it (ABOUT-5). */
  after?: (name: string) => JSX.Element;
  /** More inputs at the end of a group, which is added when no field names it. */
  extra?: { group: string; content: () => JSX.Element };
  /**
   * An entry's own fields, on the form that makes it or once it is made (LOCK-1, LOCK-2): a set-once field is asked for
   * with a line saying it is final, a system field isn't asked for, and once made both read as fixed.
   */
  entry?: "new" | "made";
}) {
  /** Where a computed prop's list comes from, said in words; nothing for a prop an editor sets. */
  const computed = (name: string, field: AnyField) =>
    isQuery(field)
      ? `${fieldLabel(name, field)} are listed automatically from ${new Intl.ListFormat("en", { type: "disjunction" }).format(field.query.targets.map((target) => typeLabel(props.context.config, target)))} entries.`
      : field.kind === "pageQuery"
        ? `${fieldLabel(name, field)} come from the page's "${(field as AnyField & { pageQuery: string }).pageQuery}" list.`
        : undefined;
  // What `showIf` conditions read: the values as they are, with each field's default where it has none.
  const current = () => Object.fromEntries(Object.entries(props.fields).map(([name, field]) => [name, props.values[name] ?? field.options.default]));
  const sectionsWithExtra = () => {
    const sections = groupFields(props.fields);
    const extra = props.extra;
    return extra && !sections.some((section) => section.group === extra.group) ? [...sections, { group: extra.group, entries: [] }] : sections;
  };
  const fixed = (field: AnyField) => (props.entry ? fixedOf(field) : undefined);
  const asked = (field: AnyField): AnyField =>
    props.entry === "new" && fixed(field) === "once" ? { ...field, options: { ...field.options, help: field.options.help ? `${field.options.help.trim()}\n${ONCE_NOTE}` : ONCE_NOTE } } : field;
  const input = ([name, field]: [string, AnyField]) => (
    <Show when={isShown(field.options.showIf, current()) && !(props.entry === "new" && fixed(field) === "system")}>
      <Show
        when={!(props.entry === "made" && fixed(field))}
        fallback={<FixedValue label={fieldLabel(name, field)} value={fixedText(props.values[name])} note={fixed(field) === "once" ? "Set when the entry was made." : "Filled in by the site."} />}
      >
      <Show
        when={!computed(name, field)}
        fallback={
          <p class="cms-muted" data-query={name}>
            {computed(name, field)}
          </p>
        }
      >
        <div class="cms-param-field" data-param={props.params?.has(name) ? "" : undefined}>
          <Show when={props.params?.has(name) ? props.params : undefined}>
            {(params) => (
              <button type="button" class="cms-param-mark" aria-label={`${fieldLabel(name, field)} is a parameter. Show it in the Fragment tab`} ref={tooltip(() => "A parameter: each page can set its own. Show it in the Fragment tab")} onClick={() => params().open(name)}>
                Parameter
              </button>
            )}
          </Show>
          <FieldInput
            context={props.context}
            field={asked(field)}
            label={fieldLabel(name, field)}
            path={name}
            siblings={current}
            value={props.values[name] ?? field.options.default}
            onChange={(path, value) => props.onChange([name, ...path], value)}
          />
        </div>
        {props.after?.(name)}
      </Show>
      </Show>
    </Show>
  );
  return (
    <div class="cms-fields">
      <For each={sectionsWithExtra()}>
        {(section) => (
          <Show when={section.group} fallback={<For each={section.entries}>{input}</For>}>
            {(group) => (
              <fieldset class="cms-field-group">
                <legend>{group()}</legend>
                <For each={section.entries}>{input}</For>
                <Show when={props.extra?.group === group()}>{props.extra!.content()}</Show>
              </fieldset>
            )}
          </Show>
        )}
      </For>
    </div>
  );
}
