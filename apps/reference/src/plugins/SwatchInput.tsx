import type { FieldInputProps } from "@cms/editor";
import { ColorSwatch, tooltip } from "@cms/ui";
import { For } from "solid-js";
import "./swatch.css";

/** Color tokens as a row of swatches. Built from @cms/ui, so it matches the editor in both themes. */
export default function SwatchInput(props: FieldInputProps) {
  const colors = () => Object.keys(props.config.tokens).filter((name) => name.startsWith("color."));
  const current = () => (props.value as { token: string } | undefined)?.token;
  return (
    <div class="swatch-input" role="radiogroup" aria-label={props.label}>
      <button type="button" class="swatch-input-choice" role="radio" aria-checked={current() ? "false" : "true"} aria-label="None" ref={tooltip(() => "None")} onClick={() => props.onChange(undefined)}>
        <ColorSwatch color={undefined} size="lg" shape="circle" />
      </button>
      <For each={colors()}>
        {(name) => (
          <button
            type="button"
            class="swatch-input-choice"
            role="radio"
            aria-checked={current() === name ? "true" : "false"}
            aria-label={name}
            ref={tooltip(() => name.replace(".", " / "))}
            onClick={() => props.onChange({ token: name })}
          >
            <ColorSwatch color={String(props.config.tokens[name])} size="lg" shape="circle" />
          </button>
        )}
      </For>
    </div>
  );
}
