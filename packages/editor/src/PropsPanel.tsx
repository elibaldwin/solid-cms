import type { AnyField, Block, FieldMap } from "@cms/core";
import { For, Match, Show, Switch } from "solid-js";

function FieldInput(props: { name: string; field: AnyField; value: unknown; onChange: (value: unknown) => void }) {
  const choices = () => (props.field as unknown as { choices?: readonly string[] }).choices ?? [];
  return (
    <label class="cms-field">
      <span>{props.name}</span>
      <Switch fallback={<small>{props.field.kind} fields can't be edited here yet.</small>}>
        <Match when={props.field.kind === "text"}>
          <input type="text" value={(props.value as string | undefined) ?? ""} onInput={(event) => props.onChange(event.currentTarget.value)} />
        </Match>
        <Match when={props.field.kind === "number"}>
          <input
            type="number"
            value={(props.value as number | undefined) ?? ""}
            onInput={(event) => props.onChange(event.currentTarget.value === "" ? undefined : event.currentTarget.valueAsNumber)}
          />
        </Match>
        <Match when={props.field.kind === "boolean"}>
          <input type="checkbox" checked={props.value === true} onChange={(event) => props.onChange(event.currentTarget.checked)} />
        </Match>
        <Match when={props.field.kind === "select"}>
          <select value={(props.value as string | undefined) ?? ""} onChange={(event) => props.onChange(event.currentTarget.value)}>
            <For each={choices()}>{(choice) => <option value={choice}>{choice}</option>}</For>
          </select>
        </Match>
      </Switch>
      <Show when={props.field.options.help}>
        <small>{props.field.options.help}</small>
      </Show>
    </label>
  );
}

/** Inputs for the selected block, generated from its component's prop schema. */
export function PropsPanel(props: { fields: FieldMap; block: Block; onChange: (name: string, value: unknown) => void }) {
  return (
    <For each={Object.entries(props.fields)}>
      {([name, field]) => (
        <FieldInput
          name={name}
          field={field}
          value={props.block.props[name] ?? field.options.default}
          onChange={(value) => props.onChange(name, value)}
        />
      )}
    </For>
  );
}
