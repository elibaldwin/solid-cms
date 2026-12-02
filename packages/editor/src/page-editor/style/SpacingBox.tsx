import type { StyleValue } from "@cms/core";
import { Button, NumberInput, Popover, SegmentedControl } from "@cms/ui";
import { For, Show, createSignal } from "solid-js";
import { useStyle } from "./context";
import { Overridden } from "./controls";
import { changesFor, changesForAll, conditionOf, parseLength, shortValue, tokenChoices } from "./model";

const SIDES = ["top", "right", "bottom", "left"] as const;
type Side = (typeof SIDES)[number];
const OPPOSITE: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };
type Reach = "side" | "axis" | "all";

/** One side of the box: a button showing its value, which opens the editor for it. */
function BoxSide(props: { box: "margin" | "padding"; side: Side }) {
  const style = useStyle();
  const property = () => `${props.box}-${props.side}`;
  const label = () => `${props.box === "margin" ? "Margin" : "Padding"} ${props.side}`;
  const resolved = () => style.resolve(property());
  const value = () => {
    const now = resolved();
    return now.status === "unset" ? undefined : now.value;
  };
  const [reach, setReach] = createSignal<Reach>("side");
  const tokens = () => tokenChoices(style.config, "spacing");
  const raw = () => {
    const current = value();
    return current && "raw" in current ? current.raw : undefined;
  };
  const length = () => parseLength(raw());
  const computed = () => parseLength(style.computed(property()));
  const unit = () => (raw() === "auto" ? "auto" : (length()?.unit || computed()?.unit || "px"));
  // What the button shows: the value set or inherited here, else the number the preview computes.
  const shown = () => shortValue(value()) || (computed() ? String(computed()!.value) : "–");
  const note = () => {
    const over = style.overriddenAt(property());
    return (resolved().status === "unset" ? ", not set" : resolved().status === "inherited" ? ", inherited" : "") + (over ? `, overridden at ${over}` : "");
  };

  /** Applies a value to this side, to it and the one opposite, or to all four, as one step. */
  const apply = (next: StyleValue | null) => {
    if (reach() === "all") return style.setMany(changesForAll(props.box, next));
    const map = { ...style.styles()?.[conditionOf(style.scope().breakpoint, style.scope().state)] };
    let changes: Record<string, StyleValue | null> = {};
    for (const side of reach() === "axis" ? [props.side, OPPOSITE[props.side]] : [props.side]) {
      changes = { ...changes, ...changesFor(map, `${props.box}-${side}`, next) };
      // What the first change wrote out is what the second starts from.
      for (const [name, change] of Object.entries(changes)) {
        if (change === null) delete map[name];
        else map[name] = change;
      }
    }
    style.setMany(changes);
  };

  return (
    <Popover
      label={label()}
      placement={props.side === "bottom" ? "bottom" : props.side === "top" ? "top" : props.side}
      trigger={(trigger) => (
        <button type="button" class="cms-box-side" data-side={props.side} data-status={resolved().status} data-overridden={style.overriddenAt(property()) ? "" : undefined} aria-label={`${label()}: ${shown()}${note()}`} {...trigger}>
          {shown()}
        </button>
      )}
    >
      <div class="cms-box-editor">
        <p class="cms-h3">{label()}</p>
        <Overridden property={property()} />
        <Show when={tokens().length > 0}>
          <div class="cms-box-tokens" role="group" aria-label={`${label()} tokens`}>
            <For each={tokens()}>
              {(token) => (
                <Button size="sm" variant="ghost" pressed={value() !== undefined && "token" in value()! && (value() as { token: string }).token === token.name} onClick={() => apply({ token: token.name })}>
                  {token.label}
                  <span class="cms-muted">{token.value}</span>
                </Button>
              )}
            </For>
          </div>
        </Show>
        <Show when={style.rawAllowed()}>
          <NumberInput
            size="sm"
            label={`${label()} value`}
            leading="Custom"
            value={length()?.value}
            placeholder={raw() === "auto" ? "auto" : computed() ? String(computed()!.value) : "0"}
            unit={unit()}
            units={["px", "rem", "em", "%", ...(props.box === "margin" ? ["auto"] : [])]}
            min={props.box === "padding" ? 0 : undefined}
            onChange={(next) => apply(next === undefined ? null : { raw: `${next}${unit() === "auto" ? "px" : unit()}` })}
            onUnitChange={(next) => apply({ raw: next === "auto" ? "auto" : `${length()?.value ?? computed()?.value ?? 0}${next}` })}
          />
        </Show>
        <SegmentedControl
          size="sm"
          fill
          label="Apply to"
          value={reach()}
          onChange={setReach}
          options={[
            { value: "side", label: "This side" },
            { value: "axis", label: props.side === "top" || props.side === "bottom" ? "Top and bottom" : "Left and right" },
            { value: "all", label: "All sides" },
          ]}
        />
        <Button size="sm" variant="ghost" disabled={resolved().status !== "set"} onClick={() => apply(null)}>
          Reset
        </Button>
      </div>
    </Popover>
  );
}

/**
 * Margin and padding as the box model draws them: the margin around the border, the padding inside it.
 * Each side is a button. A value set here is in full contrast; one that is inherited or only computed is muted.
 */
export function SpacingBox() {
  const style = useStyle();
  const size = () => {
    const width = parseLength(style.computed("width"));
    const height = parseLength(style.computed("height"));
    return width && height ? `${Math.round(width.value)} × ${Math.round(height.value)}` : "";
  };
  return (
    <div class="cms-box" role="group" aria-label="Margin and padding">
      <div class="cms-box-ring" data-box="margin">
        <span class="cms-box-name">Margin</span>
        <For each={SIDES}>{(side) => <BoxSide box="margin" side={side} />}</For>
        <div class="cms-box-ring" data-box="padding">
          <span class="cms-box-name">Padding</span>
          <For each={SIDES}>{(side) => <BoxSide box="padding" side={side} />}</For>
          <div class="cms-box-content">{size()}</div>
        </div>
      </div>
    </div>
  );
}
