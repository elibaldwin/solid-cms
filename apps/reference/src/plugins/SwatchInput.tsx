import type { FieldInputProps } from "@cms/editor";
import { For, Show } from "solid-js";

export default function SwatchInput(props: FieldInputProps) {
  const colors = () => Object.keys(props.config.tokens).filter((name) => name.startsWith("color."));
  const current = () => (props.value as { token: string } | undefined)?.token;
  return (
    <div role="radiogroup" aria-label={props.label} style={{ display: "flex", gap: "6px", "align-items": "center" }}>
      <For each={colors()}>
        {(name) => (
          <button
            type="button"
            role="radio"
            aria-checked={current() === name ? "true" : "false"}
            aria-label={name}
            title={name}
            style={{
              width: "24px",
              height: "24px",
              "border-radius": "50%",
              cursor: "pointer",
              background: String(props.config.tokens[name]),
              border: current() === name ? "3px solid #2563eb" : "1px solid #d1d5db",
            }}
            onClick={() => props.onChange({ token: name })}
          />
        )}
      </For>
      <button type="button" role="radio" aria-checked={current() ? "false" : "true"} aria-label="None" onClick={() => props.onChange(undefined)}>
        None
      </button>
      <Show when={props.issue}>
        <small>{props.issue}</small>
      </Show>
    </div>
  );
}
