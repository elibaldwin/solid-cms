import { For, Show, createMemo, createSignal } from "solid-js";
import { Slider } from "./Choice";
import { CommitInput } from "./Input";
import { tooltip } from "./Tooltip";

/** A small sample of a color. Given a dark value too, it shows both, split on the diagonal. */
export function ColorSwatch(props: { color: string | undefined; dark?: string | undefined; size?: "md" | "lg"; shape?: "square" | "circle"; label?: string; class?: string }) {
  const paint = () => {
    if (!props.color) return undefined;
    return props.dark ? `linear-gradient(135deg, ${props.color} 50%, ${props.dark} 50%)` : props.color;
  };
  return (
    <span
      class={["cms-swatch", props.class]}
      data-size={props.size}
      data-shape={props.shape}
      data-empty={props.color ? undefined : ""}
      role={props.label ? "img" : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : "true"}
    >
      <span class="cms-swatch-fill" style={{ background: paint() }} />
    </span>
  );
}

interface Hsva {
  h: number;
  s: number;
  v: number;
  a: number;
}

const HEX = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function parseHex(value: string | undefined): Hsva | undefined {
  const match = HEX.exec(value?.trim() ?? "");
  if (!match) return undefined;
  let hex = match[1]!;
  if (hex.length <= 4) hex = [...hex].map((digit) => digit + digit).join("");
  const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255) as [number, number, number];
  const a = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1;
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  const h = delta === 0 ? 0 : max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return { h: h * 60, s: max === 0 ? 0 : delta / max, v: max, a };
}

export function toHex({ h, s, v, a }: Hsva): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))
      .toString(16)
      .padStart(2, "0");
  };
  const alpha = a >= 1 ? "" : Math.round(a * 255).toString(16).padStart(2, "0");
  return `#${channel(5)}${channel(3)}${channel(1)}${alpha}`;
}

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

/**
 * Picks a color: a saturation and brightness area, hue and opacity sliders, and a hex box.
 * Optional swatches (design tokens, usually) sit above as one-click choices.
 * The value is hex, with two more digits when it isn't fully opaque.
 */
export function ColorPicker(props: {
  value: string | undefined;
  onChange: (hex: string) => void;
  label?: string;
  /** Leave out the opacity slider. */
  opaque?: boolean;
  swatches?: readonly { label: string; color: string }[];
  class?: string;
}) {
  const parsed = createMemo(() => parseHex(props.value) ?? { h: 0, s: 0, v: 0, a: 1 });
  // A gray has no hue of its own, so the slider keeps the last one the user set.
  const [keptHue, setKeptHue] = createSignal<number | undefined>();
  const hue = () => (parsed().s > 0 && parsed().v > 0 ? parsed().h : (keptHue() ?? parsed().h));
  const emit = (change: Partial<Hsva>) => props.onChange(toHex({ ...parsed(), h: hue(), ...change }));

  const pick = (event: PointerEvent, area: HTMLElement) => {
    const box = area.getBoundingClientRect();
    emit({
      s: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
      v: 1 - Math.min(1, Math.max(0, (event.clientY - box.top) / box.height)),
    });
  };
  const onAreaDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const area = event.currentTarget as HTMLElement;
    area.setPointerCapture(event.pointerId);
    area.focus();
    pick(event, area);
    const move = (moved: PointerEvent) => pick(moved, area);
    const end = () => {
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerup", end);
      area.removeEventListener("pointercancel", end);
    };
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerup", end);
    area.addEventListener("pointercancel", end);
  };
  const onAreaKey = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.1 : 0.01;
    const { s, v } = parsed();
    const change =
      event.key === "ArrowRight" ? { s: s + step } : event.key === "ArrowLeft" ? { s: s - step } : event.key === "ArrowUp" ? { v: v + step } : event.key === "ArrowDown" ? { v: v - step } : undefined;
    if (!change) return;
    event.preventDefault();
    emit({ s: Math.min(1, Math.max(0, change.s ?? s)), v: Math.min(1, Math.max(0, change.v ?? v)) });
  };

  return (
    <div class={["cms-color-picker", props.class]} role="group" aria-label={props.label ?? "Color"}>
      <Show when={props.swatches?.length}>
        <div class="cms-color-swatches" role="list">
          <For each={props.swatches}>
            {(swatch) => (
              <span role="listitem">
                <button
                  ref={tooltip(() => swatch.label)}
                  type="button"
                  class="cms-color-swatch-button"
                  aria-label={swatch.label}
                  aria-pressed={parseHex(swatch.color) && toHex(parseHex(swatch.color)!) === toHex(parsed()) ? "true" : "false"}
                  onClick={() => props.onChange(swatch.color)}
                >
                  <ColorSwatch color={swatch.color} size="lg" />
                </button>
              </span>
            )}
          </For>
        </div>
      </Show>
      <div
        class="cms-color-area"
        role="slider"
        tabindex={0}
        aria-label="Saturation and brightness"
        aria-valuenow={Math.round(parsed().s * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`Saturation ${percent(parsed().s)}, brightness ${percent(parsed().v)}`}
        style={{ "--cms-color-hue": `hsl(${hue()} 100% 50%)` }}
        onPointerDown={onAreaDown}
        onKeyDown={onAreaKey}
      >
        <span class="cms-color-thumb" style={{ left: percent(parsed().s), top: percent(1 - parsed().v), background: toHex({ ...parsed(), h: hue(), a: 1 }) }} />
      </div>
      <Slider
        class="cms-color-hue"
        aria-label="Hue"
        min={0}
        max={360}
        value={Math.round(hue())}
        onInput={(event) => {
          const next = event.currentTarget.valueAsNumber;
          setKeptHue(next);
          emit({ h: next });
        }}
      />
      <Show when={!props.opaque}>
        <Slider
          class="cms-color-alpha"
          aria-label="Opacity"
          min={0}
          max={100}
          value={Math.round(parsed().a * 100)}
          style={{ "--cms-color-solid": toHex({ ...parsed(), h: hue(), a: 1 }) }}
          onInput={(event) => emit({ a: event.currentTarget.valueAsNumber / 100 })}
        />
      </Show>
      <div class="cms-color-value">
        <ColorSwatch color={props.value} size="lg" />
        <CommitInput
          aria-label="Hex color"
          class="cms-mono"
          spellcheck="false"
          value={props.value ?? ""}
          onCommit={(typed) => {
            // Something that isn't a color is dropped, and the box goes back to the current one.
            const next = parseHex(typed);
            if (next) props.onChange(toHex(next));
          }}
        />
      </div>
    </div>
  );
}
