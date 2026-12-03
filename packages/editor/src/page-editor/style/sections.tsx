import { HIDDEN_PROPERTY, imageSource, isHiddenAt, sectionOf, styleProblem, type StyleValue } from "@cms/core";
import { Button, Callout, Combobox, CommitInput, IconButton, NumberInput, Slider, Toggle } from "@cms/ui";
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignHorizontalSpaceAround,
  AlignHorizontalSpaceBetween,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  ArrowDown,
  ArrowRight,
  Ban,
  Baseline,
  CaseLower,
  CaseSensitive,
  CaseUpper,
  Plus,
  StretchHorizontal,
  Strikethrough,
  Underline,
  X,
} from "@cms/ui/icons";
import { For, Show, createMemo, createSignal } from "solid-js";
import { AssetDialog } from "../../content/assets/AssetPicker";
import { useEnv } from "../../shell/env";
import { useStyle } from "./context";
import { StyleField, StyleRow, computedHex, type Choice } from "./controls";
import { BOXES, conditionOf, parseLength } from "./model";
import { SpacingBox } from "./SpacingBox";

const SIDES = ["top", "right", "bottom", "left"] as const;
const words = (values: readonly string[]): Choice[] => values.map((value) => ({ value, label: value.replace(/-/g, " ") }));
const SIZE_KEYWORDS = { size: ["auto"], max: ["none"], min: ["auto"] };

/** What a property is in effect: set or inherited here, else what the preview computes. */
function useEffective(property: string) {
  const style = useStyle();
  return () => {
    const resolved = style.resolve(property);
    return resolved.status !== "unset" && "raw" in resolved.value ? resolved.value.raw : style.computed(property);
  };
}

export function LayoutSection() {
  const style = useStyle();
  const display = useEffective("display");
  const template = useEffective("grid-template-columns");
  const flex = () => display().includes("flex");
  const grid = () => display().includes("grid");
  // The count is read back only from a value this control wrote.
  const columns = () => (style.resolve("grid-template-columns").status === "unset" ? undefined : /^repeat\((\d+),/.exec(template())?.[1]);
  return (
    <>
      <StyleField
        property="display"
        label="Display"
        kind="choice"
        wide
        choices={[
          { value: "block", label: "Block" },
          { value: "flex", label: "Flex" },
          { value: "grid", label: "Grid" },
          { value: "inline-block", label: "Inline" },
          { value: "none", label: "None" },
        ]}
      />
      <Show when={flex()}>
        <StyleField
          property="flex-direction"
          label="Direction"
          kind="choice"
          choices={[
            { value: "row", label: "Row", icon: ArrowRight },
            { value: "column", label: "Column", icon: ArrowDown },
          ]}
        />
        <StyleField property="flex-wrap" label="Wrap" kind="choice" choices={[{ value: "nowrap", label: "No wrap" }, { value: "wrap", label: "Wrap" }]} />
      </Show>
      <Show when={flex() || grid()}>
        <StyleField
          property="justify-content"
          label="Justify"
          kind="choice"
          wide
          choices={[
            { value: "flex-start", label: "Start", icon: AlignHorizontalJustifyStart },
            { value: "center", label: "Center", icon: AlignHorizontalJustifyCenter },
            { value: "flex-end", label: "End", icon: AlignHorizontalJustifyEnd },
            { value: "space-between", label: "Space between", icon: AlignHorizontalSpaceBetween },
            { value: "space-around", label: "Space around", icon: AlignHorizontalSpaceAround },
          ]}
        />
        <StyleField
          property="align-items"
          label="Align"
          kind="choice"
          wide
          choices={[
            { value: "flex-start", label: "Start", icon: AlignStartHorizontal },
            { value: "center", label: "Center", icon: AlignCenterHorizontal },
            { value: "flex-end", label: "End", icon: AlignEndHorizontal },
            { value: "stretch", label: "Stretch", icon: StretchHorizontal },
            { value: "baseline", label: "Baseline", icon: Baseline },
          ]}
        />
        <StyleField property="gap" label="Gap" kind="length" min={0} />
      </Show>
      <Show when={grid()}>
        <StyleRow property="grid-template-columns" label="Columns">
          <NumberInput
            size="sm"
            label="Columns"
            min={1}
            max={24}
            value={columns() ? Number(columns()) : undefined}
            placeholder="count"
            onChange={(count) => style.set("grid-template-columns", count === undefined ? null : { raw: `repeat(${count}, minmax(0, 1fr))` })}
          />
        </StyleRow>
        <StyleField property="grid-template-rows" label="Rows" kind="text" placeholder="auto" />
      </Show>
    </>
  );
}

export function SizeSection() {
  return (
    <>
      <div class="cms-style-pair">
        <StyleField property="width" label="Width" kind="length" keywords={SIZE_KEYWORDS.size} min={0} />
        <StyleField property="height" label="Height" kind="length" keywords={SIZE_KEYWORDS.size} min={0} />
        <StyleField property="min-width" label="Min width" kind="length" keywords={SIZE_KEYWORDS.min} min={0} />
        <StyleField property="min-height" label="Min height" kind="length" keywords={SIZE_KEYWORDS.min} min={0} />
        <StyleField property="max-width" label="Max width" kind="length" keywords={SIZE_KEYWORDS.max} min={0} />
        <StyleField property="max-height" label="Max height" kind="length" keywords={SIZE_KEYWORDS.max} min={0} />
      </div>
      <StyleField
        property="aspect-ratio"
        label="Aspect ratio"
        kind="choice"
        display="select"
        choices={[
          { value: "auto", label: "Auto" },
          { value: "1 / 1", label: "Square, 1 / 1" },
          { value: "4 / 3", label: "4 / 3" },
          { value: "3 / 2", label: "3 / 2" },
          { value: "16 / 9", label: "Wide, 16 / 9" },
        ]}
      />
    </>
  );
}

export const SpacingSection = () => <SpacingBox />;

export function PositionSection() {
  const position = useEffective("position");
  return (
    <>
      <StyleField property="position" label="Position" kind="choice" display="select" choices={words(["static", "relative", "absolute", "fixed", "sticky"])} />
      {/* Offsets do nothing on a static box, so they aren't offered for one. */}
      <Show when={position() !== "static" && position() !== ""}>
        <div class="cms-style-pair">
          <For each={SIDES}>{(side) => <StyleField property={side} label={side.charAt(0).toUpperCase() + side.slice(1)} kind="length" keywords={["auto"]} />}</For>
        </div>
        <StyleField property="z-index" label="Z index" kind="number" step={1} />
      </Show>
    </>
  );
}

export function TypographySection() {
  return (
    <>
      <StyleField property="font-family" label="Font" kind="text" wide />
      <div class="cms-style-pair">
        <StyleField property="font-size" label="Size" kind="length" min={0} />
        <StyleField property="font-weight" label="Weight" kind="choice" display="select" choices={["100", "200", "300", "400", "500", "600", "700", "800", "900"].map((value) => ({ value, label: value }))} />
        <StyleField property="line-height" label="Line height" kind="length" units={["", "px", "rem", "em", "%"]} keywords={["normal"]} min={0} step={0.1} />
        <StyleField property="letter-spacing" label="Letter spacing" kind="length" units={["em", "px", "rem"]} keywords={["normal"]} step={0.01} />
      </div>
      <StyleField property="color" label="Color" kind="color" />
      <StyleField
        property="text-align"
        label="Align"
        kind="choice"
        choices={[
          { value: "left", label: "Left", icon: AlignLeft },
          { value: "center", label: "Center", icon: AlignCenter },
          { value: "right", label: "Right", icon: AlignRight },
          { value: "justify", label: "Justify", icon: AlignJustify },
        ]}
      />
      <StyleField
        property="text-decoration-line"
        label="Decoration"
        kind="choice"
        choices={[
          { value: "none", label: "None", icon: Ban },
          { value: "underline", label: "Underline", icon: Underline },
          { value: "line-through", label: "Strike through", icon: Strikethrough },
        ]}
      />
      <StyleField
        property="text-transform"
        label="Case"
        kind="choice"
        choices={[
          { value: "none", label: "As typed", icon: Ban },
          { value: "uppercase", label: "Uppercase", icon: CaseUpper },
          { value: "lowercase", label: "Lowercase", icon: CaseLower },
          { value: "capitalize", label: "Capitalize", icon: CaseSensitive },
        ]}
      />
    </>
  );
}

export function BackgroundSection() {
  const style = useStyle();
  const env = useEnv();
  const image = useEffective("background-image");
  const [choosing, setChoosing] = createSignal(false);
  return (
    <>
      <StyleField property="background-color" label="Color" kind="color" />
      <StyleField property="background-image" label="Image" kind="text" placeholder="url(…)" wide />
      {/* A picture is a raw value: there is no token for one. So the library is offered where raw values are. */}
      <Show when={style.rawAllowed()}>
        <div class="cms-style-more">
          <Button size="sm" onClick={() => setChoosing(true)}>
            Choose from assets…
          </Button>
        </div>
        <AssetDialog
          api={env.api}
          open={choosing()}
          accept="image/*"
          onClose={() => setChoosing(false)}
          // The widest resized copy, not the upload itself, which may be many megabytes.
          onPick={(asset) => style.setMany({ "background-image": { raw: `url("${imageSource(asset).src}")` }, ...(image() === "" || image() === "none" ? { "background-size": { raw: "cover" }, "background-position": { raw: "center" } } : {}) })}
        />
      </Show>
      {/* How an image is fitted only matters once there is one. */}
      <Show when={image() !== "" && image() !== "none"}>
        <StyleField property="background-size" label="Size" kind="choice" choices={words(["auto", "cover", "contain"])} />
        <StyleField property="background-position" label="Position" kind="choice" display="select" choices={words(["center", "top", "bottom", "left", "right", "top left", "top right", "bottom left", "bottom right"])} />
        <StyleField property="background-repeat" label="Repeat" kind="choice" display="select" choices={words(["no-repeat", "repeat", "repeat-x", "repeat-y"])} />
      </Show>
    </>
  );
}

const BORDER_STYLES = words(["none", "solid", "dashed", "dotted", "double"]);

export function BorderSection() {
  const style = useStyle();
  // Per-side and per-corner controls open by themselves when the block already has such values.
  const anySide = () => [...BOXES["border-width"]!, ...BOXES["border-style"]!, ...BOXES["border-color"]!].some((property) => style.styles()?.[conditionOf(style.scope().breakpoint, style.scope().state)]?.[property]);
  const anyCorner = () => BOXES["border-radius"]!.some((property) => style.styles()?.[conditionOf(style.scope().breakpoint, style.scope().state)]?.[property]);
  const [sides, setSides] = createSignal(false);
  const [corners, setCorners] = createSignal(false);
  return (
    <>
      <Show
        when={sides() || anySide()}
        fallback={
          <>
            <StyleField property="border-style" label="Style" kind="choice" display="select" choices={BORDER_STYLES} />
            <StyleField property="border-width" label="Width" kind="length" units={["px", "rem", "em"]} min={0} />
            <StyleField property="border-color" label="Color" kind="color" />
          </>
        }
      >
        <For each={SIDES}>
          {(side) => (
            <fieldset class="cms-style-group">
              <legend class="cms-caps">{side}</legend>
              <StyleField property={`border-${side}-style`} label={`${side} style`} kind="choice" display="select" choices={BORDER_STYLES} />
              <StyleField property={`border-${side}-width`} label={`${side} width`} kind="length" units={["px", "rem", "em"]} min={0} />
              <StyleField property={`border-${side}-color`} label={`${side} color`} kind="color" />
            </fieldset>
          )}
        </For>
      </Show>
      <label class="cms-style-toggle">
        <Toggle checked={sides() || anySide()} disabled={anySide()} onChange={setSides} aria-label="Each side separately" />
        Each side separately
      </label>
      <Show when={corners() || anyCorner()} fallback={<StyleField property="border-radius" label="Radius" kind="length" units={["px", "rem", "em", "%"]} min={0} />}>
        <div class="cms-style-pair">
          <For each={BOXES["border-radius"]}>
            {(property) => <StyleField property={property} label={property.replace("border-", "").replace("-radius", "").replace("-", " ")} kind="length" units={["px", "rem", "em", "%"]} min={0} />}
          </For>
        </div>
      </Show>
      <label class="cms-style-toggle">
        <Toggle checked={corners() || anyCorner()} disabled={anyCorner()} onChange={setCorners} aria-label="Each corner separately" />
        Each corner separately
      </label>
    </>
  );
}

/** A single shadow as its parts: offsets, blur, spread (box shadows only) and a color. */
function parseShadow(raw: string | undefined): { lengths: number[]; color: string } | undefined {
  if (!raw || raw === "none") return undefined;
  const color = /(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+)\s*$/i.exec(raw.trim())?.[1] ?? "";
  const lengths = raw.replace(color, "").trim().split(/\s+/).map((part) => parseLength(part)?.value);
  return lengths.length >= 2 && lengths.every((length) => length !== undefined) ? { lengths: lengths as number[], color: color || "#000000" } : undefined;
}

function ShadowField(props: { property: "box-shadow" | "text-shadow"; label: string }) {
  const style = useStyle();
  const resolved = () => style.resolve(props.property);
  const raw = () => {
    const now = resolved();
    return now.status !== "unset" && "raw" in now.value ? now.value.raw : undefined;
  };
  const parts = () => parseShadow(raw());
  const names = () => (props.property === "box-shadow" ? ["X", "Y", "Blur", "Spread"] : ["X", "Y", "Blur"]);
  const write = (lengths: number[], color: string) => style.set(props.property, { raw: `${lengths.map((length) => `${length}px`).join(" ")} ${color}` });
  const start = () => (props.property === "box-shadow" ? write([0, 4, 12, 0], "#00000026") : write([0, 1, 2], "#00000040"));
  return (
    // Shadow controls appear only once there is a shadow to control.
    <Show
      when={resolved().status !== "unset"}
      fallback={
        <Button size="sm" variant="ghost" icon={Plus} onClick={start}>
          Add {props.label.toLowerCase()}
        </Button>
      }
    >
      <StyleField property={props.property} label={props.label} kind="text" wide />
      <Show when={parts()}>
        {(shadow) => (
          <div class="cms-style-shadow" role="group" aria-label={`${props.label} values`}>
            <For each={names()}>
              {(name, index) => (
                <NumberInput
                  size="sm"
                  label={`${props.label} ${name.toLowerCase()}`}
                  leading={name}
                  value={shadow().lengths[index()] ?? 0}
                  onChange={(next) => write(names().map((_name, at) => (at === index() ? (next ?? 0) : (shadow().lengths[at] ?? 0))), shadow().color)}
                />
              )}
            </For>
            <CommitInput size="sm" class="cms-mono" aria-label={`${props.label} color`} value={computedHex(shadow().color) ?? shadow().color} onCommit={(typed) => write(shadow().lengths, typed.trim() || "#000000")} />
          </div>
        )}
      </Show>
    </Show>
  );
}

export function EffectsSection() {
  const style = useStyle();
  const opacity = () => {
    const resolved = style.resolve("opacity");
    const raw = resolved.status !== "unset" && "raw" in resolved.value ? resolved.value.raw : style.computed("opacity");
    return Number.isFinite(Number(raw)) && raw !== "" ? Number(raw) : 1;
  };
  const blur = () => {
    const resolved = style.resolve("filter");
    return resolved.status !== "unset" && "raw" in resolved.value ? Number(/blur\(([\d.]+)px\)/.exec(resolved.value.raw)?.[1]) || undefined : undefined;
  };
  return (
    <>
      <StyleRow property="opacity" label="Opacity">
        <Slider aria-label="Opacity" min={0} max={100} value={Math.round(opacity() * 100)} onInput={(event) => style.set("opacity", { raw: String(event.currentTarget.valueAsNumber / 100) })} />
        <span class="cms-style-readout">{Math.round(opacity() * 100)}%</span>
      </StyleRow>
      <ShadowField property="box-shadow" label="Shadow" />
      <ShadowField property="text-shadow" label="Text shadow" />
      <StyleRow property="filter" label="Blur">
        <NumberInput size="sm" label="Blur" unit="px" min={0} value={blur()} placeholder="0" onChange={(next) => style.set("filter", next ? { raw: `blur(${next}px)` } : null)} />
      </StyleRow>
    </>
  );
}

/** Hiding is per breakpoint by nature, so this section shows every breakpoint at once, whichever is being edited. */
export function VisibilitySection(props: { ranges: readonly { name: string; label: string }[] }) {
  const style = useStyle();
  return (
    <div class="cms-style-visibility" role="group" aria-label="Visible at">
      <For each={props.ranges}>
        {(range) => (
          <label class="cms-style-toggle">
            <Toggle
              checked={!isHiddenAt({ styles: style.styles() ?? {} }, range.name)}
              aria-label={`Visible at ${range.label}`}
              onChange={(visible) => style.setMany({ [HIDDEN_PROPERTY]: visible ? null : { raw: "true" } }, range.name)}
            />
            {range.label}
          </label>
        )}
      </For>
    </div>
  );
}

let knownProperties: string[] | undefined;
/** Every CSS property this browser knows, in kebab-case. Asked of the browser, so it is never out of date. */
function cssProperties(): string[] {
  knownProperties ??= [...new Set([...getComputedStyle(document.documentElement)].filter((name) => !name.startsWith("-")))].sort();
  return knownProperties;
}

/**
 * The escape hatch: any CSS property that has no control of its own. A property that does have one never shows
 * here; typing its name sets nothing and points at the section where it lives.
 */
export function CustomSection(props: { onDedicated: (property: string) => void; sectionTitle: (property: string) => string }) {
  const style = useStyle();
  const [adding, setAdding] = createSignal<string>();
  const [rejected, setRejected] = createSignal<{ property: string; value: string; problem?: string }>();
  const condition = () => conditionOf(style.scope().breakpoint, style.scope().state);
  const declared = createMemo(() => Object.entries(style.styles()?.[condition()] ?? {}).filter(([property]) => sectionOf(property) === "custom"));
  // Properties with a control of their own are listed too, saying where that control is: choosing one goes there.
  const options = () => cssProperties().map((property) => ({ value: property, label: property, ...(sectionOf(property) === "custom" ? {} : { detail: `in ${props.sectionTitle(property)}` }) }));
  const valid = (property: string, value: string) => property.startsWith("--") || CSS.supports(property, value);
  const write = (property: string, value: string) => {
    if (value === "") return style.set(property, null);
    // SMALL-19: what a save would refuse is refused here, with the reason, and never reaches the preview.
    const problem = styleProblem(property, value);
    if (problem) return setRejected({ property, value, problem });
    if (!valid(property, value)) return setRejected({ property, value });
    setRejected(undefined);
    style.set(property, { raw: value } satisfies StyleValue);
  };
  const add = (property: string) => {
    const name = property.trim().toLowerCase();
    setAdding(undefined);
    if (!name) return;
    if (sectionOf(name) !== "custom") return props.onDedicated(name);
    const problem = styleProblem(name);
    if (problem) return setRejected({ property: name, value: "", problem });
    setRejected(undefined);
    // A property starts at its initial value, which is valid for every property and changes nothing yet.
    if (!declared().some(([existing]) => existing === name)) style.set(name, { raw: name.startsWith("--") ? "0" : "initial" });
  };
  return (
    <>
      <For each={declared()}>
        {([property, value]) => (
          <div class="cms-style-row cms-style-custom" data-status="set" data-property={property}>
            <span class="cms-style-label cms-mono">{property}</span>
            <div class="cms-style-value">
              <CommitInput size="sm" class="cms-mono" aria-label={`${property} value`} invalid={rejected()?.property === property} value={"raw" in value ? value.raw : `var(--${value.token.replace(/\./g, "-")})`} onCommit={(typed) => write(property, typed.trim())} />
            </div>
            <IconButton icon={X} size="sm" label={`Remove ${property}`} onClick={() => style.set(property, null)} />
            <Show when={rejected()?.property === property && rejected()?.problem}>
              {(problem) => (
                <p class="cms-field-error cms-style-custom-problem" role="alert">
                  {problem()}
                </p>
              )}
            </Show>
          </div>
        )}
      </For>
      <Show when={rejected()?.problem && !declared().some(([property]) => property === rejected()?.property) ? rejected() : undefined}>
        {(bad) => (
          <Callout tone="danger" role="alert">
            {bad().problem}
          </Callout>
        )}
      </Show>
      <Show when={rejected()?.problem ? undefined : rejected()}>
        {(bad) => (
          <Callout tone="danger" role="alert">
            “{bad().value}” is not a valid value for {bad().property}, so it was not applied.
          </Callout>
        )}
      </Show>
      <Show when={style.rawAllowed()} fallback={<p class="cms-muted">Custom CSS isn't available for your account.</p>}>
        <Combobox size="sm" label="Add a CSS property" placeholder="Add a CSS property" allowCustom value={adding()} options={options()} onChange={add} />
      </Show>
    </>
  );
}
