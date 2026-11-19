import type { FieldMap, PropPath } from "@cms/core";
import { For } from "solid-js";
import { FieldInput, type FieldContext } from "./fields/FieldInput";
import { fieldLabel } from "./labels";

/** Inputs for a set of fields, generated from their schema. Used for a block's props, a page's own fields and entry forms. */
export function PropsPanel(props: {
  context: FieldContext;
  fields: FieldMap;
  values: Record<string, unknown>;
  onChange: (path: PropPath, value: unknown) => void;
}) {
  return (
    <div class="cms-fields">
      <For each={Object.entries(props.fields)}>
        {([name, field]) => (
          <FieldInput
            context={props.context}
            field={field}
            label={fieldLabel(name, field)}
            path={name}
            value={props.values[name] ?? field.options.default}
            onChange={(path, value) => props.onChange([name, ...path], value)}
          />
        )}
      </For>
    </div>
  );
}
