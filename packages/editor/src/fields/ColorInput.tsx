import { isCssColor, nearestColorToken, type ColorValue } from "@cms/core";
import { Button, Input, Select } from "@cms/ui";
import { Show } from "solid-js";

const CUSTOM = "__custom";

/**
 * A color field: a token of its group, first; or a CSS color of its own, which is said not to be in the design system,
 * with a way to snap it to the nearest token (FIELD-1, as RT-2 does for rich text).
 */
export function ColorInput(props: { tokens: Readonly<Record<string, string | number>>; group: string; value: ColorValue | undefined; onChange: (value: ColorValue | undefined) => void }) {
  const names = () => Object.keys(props.tokens).filter((name) => name.startsWith(`${props.group}.`));
  const raw = () => (props.value && "raw" in props.value ? props.value.raw : undefined);
  const nearest = () => {
    const value = raw();
    return value ? nearestColorToken(value, Object.fromEntries(names().map((name) => [name, props.tokens[name]!]))) : undefined;
  };
  return (
    <div class="cms-color-input">
      <Select
        value={props.value && "token" in props.value ? props.value.token : raw() !== undefined ? CUSTOM : ""}
        onChange={(event) => {
          const choice = event.currentTarget.value;
          props.onChange(choice === "" ? undefined : choice === CUSTOM ? { raw: raw() ?? "#000000" } : { token: choice });
        }}
        options={[{ value: "", label: "None" }, ...names().map((name) => ({ value: name, label: name.slice(props.group.length + 1) })), { value: CUSTOM, label: "A color of its own…" }]}
      />
      <Show when={raw() !== undefined}>
        <Input aria-label="CSS color" value={raw() ?? ""} invalid={!isCssColor(raw() ?? "")} onInput={(event) => props.onChange({ raw: event.currentTarget.value })} />
        <p class="cms-rich-legacy-note" role="note">
          Not in the design system.
          <Show when={nearest()}>
            {(found) => (
              <Button size="sm" onClick={() => props.onChange({ token: found().token })}>
                {`Snap to ${found().token.slice(props.group.length + 1)}`}
              </Button>
            )}
          </Show>
        </p>
      </Show>
    </div>
  );
}
