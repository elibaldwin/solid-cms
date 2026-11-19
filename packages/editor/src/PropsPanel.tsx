import type { FieldMap, PropPath } from "@cms/core";
import { For } from "solid-js";
import { FieldInput, type FieldContext } from "./fields/FieldInput";

/** Inputs for a set of fields, generated from their schema. Used for a block's props and for a page's own fields. */
export function PropsPanel(props: {
  context: FieldContext;
  fields: FieldMap;
  values: Record<string, unknown>;
  onChange: (path: PropPath, value: unknown) => void;
}) {
  return (
    <For each={Object.entries(props.fields)}>
      {([name, field]) => (
        <FieldInput
          context={props.context}
          field={field}
          label={name}
          path={name}
          value={props.values[name] ?? field.options.default}
          onChange={(path, value) => props.onChange([name, ...path], value)}
        />
      )}
    </For>
  );
}
