import { isQuery, type AnyField, type FieldMap, type PropPath } from "@cms/core";
import { For, Show } from "solid-js";
import { FieldInput, type FieldContext } from "./fields/FieldInput";
import { fieldLabel, typeLabel } from "./labels";

/** Inputs for a set of fields, generated from their schema. Used for a block's props, a page's own fields and entry forms. */
export function PropsPanel(props: {
  context: FieldContext;
  fields: FieldMap;
  values: Record<string, unknown>;
  onChange: (path: PropPath, value: unknown) => void;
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
          </Show>
        )}
      </For>
    </div>
  );
}
