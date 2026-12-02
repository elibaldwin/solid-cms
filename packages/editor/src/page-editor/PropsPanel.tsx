import { isQuery, isShown, type AnyField, type FieldMap, type PropPath } from "@cms/core";
import { tooltip } from "@cms/ui";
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
  const input = ([name, field]: [string, AnyField]) => (
    <Show when={isShown(field.options.showIf, current())}>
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
            field={field}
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
