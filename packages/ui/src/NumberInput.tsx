import type { JSX } from "@solidjs/web";
import { For, Show, createSignal } from "solid-js";
import { useField } from "./Field";

const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * A number with an optional unit. Type a value, step it with the arrow keys (Shift for ten steps, Alt for a tenth),
 * or drag the leading label sideways to scrub. An empty box means "no value".
 */
export function NumberInput(props: {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** The accessible name, unless a Field around it provides one. */
  label?: string;
  /** Shown inside the control before the number; it is also the handle for scrubbing. */
  leading?: JSX.Element;
  unit?: string;
  /** With more than one, the unit becomes a picker. */
  units?: readonly string[];
  onUnitChange?: (unit: string) => void;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string | undefined;
  invalid?: boolean;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  class?: string;
}) {
  const field = useField();
  // While the box is being typed in, its text is the draft; otherwise it shows the value.
  const [draft, setDraft] = createSignal<string | undefined>();
  const text = () => draft() ?? (props.value === undefined ? "" : String(round(props.value)));
  const clamp = (value: number) => round(Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, value)));
  const step = (event: { shiftKey: boolean; altKey: boolean }) => (props.step ?? 1) * (event.shiftKey ? 10 : event.altKey ? 0.1 : 1);

  const commit = (raw: string) => {
    setDraft(undefined);
    const trimmed = raw.trim();
    if (trimmed === "") return props.onChange(undefined);
    const parsed = Number.parseFloat(trimmed);
    if (Number.isFinite(parsed)) props.onChange(clamp(parsed));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const input = event.currentTarget as HTMLInputElement;
    if (event.key === "Enter") return commit(input.value);
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const from = Number.parseFloat(input.value);
    const next = clamp((Number.isFinite(from) ? from : (props.value ?? 0)) + step(event) * (event.key === "ArrowUp" ? 1 : -1));
    setDraft(undefined);
    props.onChange(next);
  };
  const onScrub = (event: PointerEvent) => {
    if (event.button !== 0 || props.disabled) return;
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    const startX = event.clientX;
    const startValue = props.value ?? 0;
    handle.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent) => props.onChange(clamp(startValue + Math.round(moved.clientX - startX) * step(moved)));
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  };

  return (
    <span class={["cms-input", "cms-number", props.class]} data-size={props.size} data-disabled={props.disabled ? "" : undefined}>
      <Show when={props.leading}>
        <span class="cms-number-scrub" aria-hidden="true" onPointerDown={onScrub}>
          {props.leading}
        </span>
      </Show>
      <input
        class="cms-input-el"
        type="text"
        inputmode="decimal"
        role="spinbutton"
        autocomplete="off"
        id={field.id(props.id)}
        aria-label={props.label}
        aria-describedby={field.describedBy(undefined)}
        aria-invalid={field.invalid(props.invalid)}
        aria-valuenow={props.value}
        aria-valuemin={props.min}
        aria-valuemax={props.max}
        aria-valuetext={props.value === undefined ? undefined : `${round(props.value)}${props.unit ?? ""}`}
        placeholder={props.placeholder}
        disabled={props.disabled}
        value={text()}
        onInput={(event) => {
          // The value follows the typing whenever the text is a number in range; the rest waits for Enter or blur.
          const typed = event.currentTarget.value;
          setDraft(typed);
          const parsed = Number(typed.trim());
          if (typed.trim() === "") props.onChange(undefined);
          else if (Number.isFinite(parsed) && clamp(parsed) === round(parsed)) props.onChange(parsed);
        }}
        onChange={(event) => commit(event.currentTarget.value)}
        onBlur={() => setDraft(undefined)}
        onKeyDown={onKeyDown}
      />
      <Show when={(props.units?.length ?? 0) > 1} fallback={<Show when={props.unit}>{<span class="cms-number-unit">{props.unit}</span>}</Show>}>
        <select
          class="cms-number-units"
          aria-label={`${props.label ?? field.label() ?? "Value"} unit`}
          disabled={props.disabled}
          value={props.unit ?? ""}
          onChange={(event) => props.onUnitChange?.(event.currentTarget.value)}
        >
          <For each={props.units}>{(unit) => <option value={unit}>{unit}</option>}</For>
        </select>
      </Show>
    </span>
  );
}
