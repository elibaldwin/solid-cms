import { isQuery, type AnyField, type FieldMap, type PropPath } from "@cms/core";
import { Checkbox } from "@cms/ui";
import { For, Show } from "solid-js";
import { FieldInput, type FieldContext } from "./fields/FieldInput";
import { fieldLabel, typeLabel } from "./labels";

/** Inputs for a set of fields, generated from their schema. Used for a block's props, a page's own fields and entry forms. */
export function PropsPanel(props: {
  context: FieldContext;
  fields: FieldMap;
  values: Record<string, unknown>;
  onChange: (path: PropPath, value: unknown) => void;
  /** For a block inside a fragment: which of its props are parameters, and how to change that. */
  params?: { has: (name: string) => boolean; toggle: (name: string, label: string) => void };
}) {
  const queried = (field: AnyField) => (isQuery(field) ? field.query.target : undefined);
  return (
    <div class="cms-fields">
      <For each={Object.entries(props.fields)}>
        {([name, field]) => (
          <Show
            when={!queried(field)}
            fallback={
              <p class="cms-muted" data-query={name}>
                {`${fieldLabel(name, field)} are listed automatically from ${typeLabel(props.context.config, queried(field) ?? "")} entries.`}
              </p>
            }
          >
            <FieldInput
              context={props.context}
              field={field}
              label={fieldLabel(name, field)}
              path={name}
              value={props.values[name] ?? field.options.default}
              onChange={(path, value) => props.onChange([name, ...path], value)}
            />
            <Show when={props.params}>
              {(params) => (
                <Checkbox class="cms-param-toggle" checked={params().has(name)} aria-label={`${fieldLabel(name, field)} is a parameter`} onChange={() => params().toggle(name, fieldLabel(name, field))}>
                  A parameter: each place can set its own
                </Checkbox>
              )}
            </Show>
          </Show>
        )}
      </For>
    </div>
  );
}
