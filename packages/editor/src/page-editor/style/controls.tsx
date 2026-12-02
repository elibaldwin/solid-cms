import type { StyleValue } from "@cms/core";
import { Button, ColorPicker, ColorSwatch, Combobox, CommitInput, IconButton, NumberInput, Popover, SegmentedControl, Select, parseHex, toHex, tooltip, type ComboboxOption, type IconNode } from "@cms/ui";
import { Hash, Palette, RotateCcw } from "@cms/ui/icons";
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import { useStyle } from "./context";
import { LENGTH_UNITS, originLabel, parseLength, tokenChoices, tokenGroupFor } from "./model";

export interface Choice {
  value: string;
  label: string;
  icon?: IconNode;
}

const rawOf = (value: StyleValue | undefined) => (value && "raw" in value ? value.raw : undefined);
const tokenOf = (value: StyleValue | undefined) => (value && "token" in value ? value.token : undefined);

/** A browser's computed color ("rgb(31, 78, 95)", "rgba(0, 0, 0, 0)") as hex, for the picker to start from. */
export function computedHex(color: string): string | undefined {
  const match = /^rgba?\(([^)]+)\)$/.exec(color.trim());
  if (!match) return parseHex(color) ? color : undefined;
  const [r = 0, g = 0, b = 0, a = 1] = match[1]!.split(/[,/\s]+/).filter(Boolean).map(Number);
  const hex = (channel: number) => Math.round(channel).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}${a < 1 ? hex(a * 255) : ""}`;
}

/** Where a wider breakpoint in force sets the property, so an edit here doesn't show: a step to edit it there (BP-3). */
export function Overridden(props: { property: string }) {
  const style = useStyle();
  return (
    <Show when={style.overriddenAt(props.property)}>
      {(name) => (
        <button type="button" class="cms-style-overridden" ref={tooltip(() => `Edit at ${name()}`)} onClick={() => style.editAt(name())}>
          Overridden at {name()}
        </button>
      )}
    </Show>
  );
}

/** One property's row: its label, where an inherited value comes from, its control, and a reset when it is set here. */
export function StyleRow(props: { property: string; label: string; children: JSX.Element; wide?: boolean }) {
  const style = useStyle();
  const resolved = () => style.resolve(props.property);
  return (
    <div class="cms-style-row" data-status={resolved().status} data-wide={props.wide ? "" : undefined} data-property={props.property}>
      <span class="cms-style-label">
        {props.label}
        <Show when={resolved().status === "inherited" ? resolved() : undefined}>
          {(inherited) => <span class="cms-style-origin">{originLabel((inherited() as Extract<ReturnType<typeof resolved>, { status: "inherited" }>).from, style.scope())}</span>}
        </Show>
        <Overridden property={props.property} />
      </span>
      <div class="cms-style-value">{props.children}</div>
      <IconButton
        class="cms-style-reset"
        icon={RotateCcw}
        size="sm"
        label={`Reset ${props.label.toLowerCase()}`}
        disabled={resolved().status !== "set"}
        onClick={() => style.set(props.property, null)}
      />
    </div>
  );
}

/**
 * A property's value, tokens first: the tokens that fit the property are offered by name with a preview,
 * and one click switches to a raw value with the right kind of input. Unset, it shows what the preview computes.
 */
export function StyleField(props: {
  property: string;
  label: string;
  kind: "length" | "color" | "choice" | "text" | "number";
  choices?: readonly Choice[];
  /** A choice is drawn as a segmented control when it has few options, or as a select. */
  display?: "segmented" | "select";
  units?: readonly string[];
  /** Words a length may be instead of a number: "auto", "none". */
  keywords?: readonly string[];
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  wide?: boolean;
}) {
  const style = useStyle();
  const resolved = () => style.resolve(props.property);
  const value = () => {
    const now = resolved();
    return now.status === "unset" ? undefined : now.value;
  };
  const computed = () => style.computed(props.property);
  const tokens = () => (props.kind === "choice" ? [] : tokenChoices(style.config, tokenGroupFor(props.property)));
  const mode = () => (tokens().length === 0 ? "raw" : style.mode(props.property));
  const setRaw = (raw: string | undefined) => style.set(props.property, raw === undefined || raw === "" ? null : { raw });
  const options = (): ComboboxOption[] =>
    tokens().map((token) => ({
      value: token.name,
      label: token.label,
      ...(tokenGroupFor(props.property) === "color" ? { swatch: token.value, swatchDark: token.dark } : { detail: token.value }),
    }));

  // A length: a number with a unit, or one of the property's keywords, which sit in the unit picker.
  const length = () => parseLength(rawOf(value()));
  const keyword = () => (props.keywords?.includes(rawOf(value()) ?? "") ? rawOf(value()) : undefined);
  const shown = () => {
    const parsed = parseLength(computed());
    return parsed ? { value: Math.round(parsed.value * 10) / 10, unit: parsed.unit } : undefined;
  };
  // Unset, a property may compute to one of its keywords ("auto", "none"): the unit picker shows that.
  const computedKeyword = () => (!value() && props.keywords?.includes(computed()) ? computed() : undefined);
  const unit = () => keyword() ?? length()?.unit ?? computedKeyword() ?? (value() ? "" : shown()?.unit) ?? "px";
  const units = () => [...(props.units ?? LENGTH_UNITS), ...(props.keywords ?? [])];
  const freeform = () => props.kind === "length" && rawOf(value()) !== undefined && !length() && !keyword();
  const toToken = () => style.setMode(props.property, "token");
  const toRaw = () => {
    // Start the raw value from what the token resolves to, so switching doesn't change how the block looks.
    const token = tokens().find((candidate) => candidate.name === tokenOf(value()));
    if (token && resolved().status === "set") style.set(props.property, { raw: token.value });
    style.setMode(props.property, "raw");
  };

  return (
    <StyleRow property={props.property} label={props.label} wide={props.wide ?? false}>
      <Switch>
        <Match when={mode() === "token"}>
          <Combobox
            size="sm"
            label={props.label}
            value={tokenOf(value())}
            options={options()}
            placeholder={value() ? (rawOf(value()) ?? "") : computed() || "Choose a token"}
            onChange={(name) => style.set(props.property, { token: name })}
          />
        </Match>
        <Match when={props.kind === "choice" && props.display !== "select"}>
          <SegmentedControl
            size="sm"
            fill
            label={props.label}
            value={rawOf(value())}
            hint={value() ? undefined : computed()}
            options={props.choices ?? []}
            onChange={(next) => setRaw(next)}
          />
        </Match>
        <Match when={props.kind === "choice"}>
          <Select size="sm" aria-label={props.label} value={rawOf(value()) ?? ""} onChange={(event) => setRaw(event.currentTarget.value)}>
            <option value="">{computed() ? `${computed()}` : "—"}</option>
            <For each={props.choices ?? []}>{(choice) => <option value={choice.value}>{choice.label}</option>}</For>
          </Select>
        </Match>
        <Match when={props.kind === "color"}>
          <Popover
            label={props.label}
            trigger={(trigger) => (
              <Button size="sm" class="cms-style-color" aria-label={`${props.label}: ${rawOf(value()) ?? (computed() || "not set")}`} {...trigger}>
                <ColorSwatch color={rawOf(value()) ?? computedHex(computed())} />
                <span class="cms-mono">{rawOf(value()) ?? computedHex(computed()) ?? "none"}</span>
              </Button>
            )}
          >
            <ColorPicker
              label={props.label}
              value={parseHex(rawOf(value())) ? rawOf(value()) : computedHex(computed())}
              onChange={(hex) => setRaw(toHex(parseHex(hex)!))}
              swatches={tokens().map((token) => ({ label: token.label, color: token.value }))}
            />
          </Popover>
        </Match>
        <Match when={props.kind === "number"}>
          <NumberInput size="sm" label={props.label} value={length()?.value} min={props.min} max={props.max} step={props.step} placeholder={shown() ? String(shown()!.value) : props.placeholder} onChange={(next) => setRaw(next === undefined ? undefined : String(next))} />
        </Match>
        <Match when={props.kind === "length" && !freeform()}>
          <NumberInput
            size="sm"
            label={props.label}
            value={length()?.value}
            min={props.min}
            max={props.max}
            step={props.step}
            placeholder={keyword() || computedKeyword() ? "" : shown() ? String(shown()!.value) : computed() || props.placeholder}
            unit={unit()}
            units={units()}
            // A number typed over a keyword takes the property's first unit: px for most, none for line-height.
            onChange={(next) => setRaw(next === undefined ? undefined : `${next}${props.keywords?.includes(unit()) ? (props.units ?? LENGTH_UNITS)[0] : unit()}`)}
            onUnitChange={(next) => setRaw(props.keywords?.includes(next) ? next : `${length()?.value ?? shown()?.value ?? 0}${next}`)}
          />
        </Match>
        <Match when={true}>
          <CommitInput size="sm" class="cms-mono" aria-label={props.label} value={rawOf(value()) ?? ""} placeholder={computed() || props.placeholder} onCommit={(typed) => setRaw(typed.trim())} />
        </Match>
      </Switch>
      <Show when={tokens().length > 0 && style.rawAllowed()}>
        <IconButton
          size="sm"
          icon={mode() === "token" ? Hash : Palette}
          label={mode() === "token" ? `Use a custom value for ${props.label.toLowerCase()}` : `Use a token for ${props.label.toLowerCase()}`}
          onClick={() => (mode() === "token" ? toRaw() : toToken())}
        />
      </Show>
    </StyleRow>
  );
}
