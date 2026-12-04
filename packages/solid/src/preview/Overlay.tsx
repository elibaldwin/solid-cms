import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createSignal } from "solid-js";
import type { DropTarget } from "./dropTarget";
import type { BlockRegistry } from "./registry";

// The overlay sits in the site's document, so it can't use the editor's stylesheet. The editor sends its theme
// as custom properties on the overlay's host element (`setTheme` on the bridge); these are the fallbacks.
const blockColor = "var(--cms-overlay-accent, #2f5fe0)";
const onAccent = "var(--cms-overlay-accent-contrast, #ffffff)";
const danger = "var(--cms-overlay-danger, #c4302b)";
// A fragment instance is outlined in a color of its own: what is inside it belongs to the fragment, not to this page.
const fragmentColor = "var(--cms-overlay-fragment, #8a4fd6)";
const font = "var(--cms-overlay-font, 500 11px/16px system-ui, sans-serif)";
const TOP = "2147483647";
// The editor may draw the preview zoomed. It sends the inverse, so labels and outlines stay the same size on screen.
const unzoom = "var(--cms-overlay-unzoom, 1)";

/** What a comparison outlines: a block the other version doesn't have, or has otherwise (DIFF-2). */
export type MarkTone = "added" | "removed" | "changed" | "moved";
export interface Mark {
  block: string;
  tone: MarkTone;
  label: string;
}
const markColors: Record<MarkTone, string> = {
  added: "var(--cms-overlay-added, #1f7a3a)",
  removed: danger,
  changed: blockColor,
  moved: "var(--cms-overlay-moved, #9a5b00)",
};

function Box(props: { rect: DOMRect; label: string; strong: boolean; fragment?: boolean; dashed?: boolean; region?: boolean; mark?: Mark; children?: JSX.Element }) {
  // The label sits above the block, or just inside it when the block touches the top of the viewport.
  const inside = () => props.rect.top < 18;
  const accent = () => (props.mark ? markColors[props.mark.tone] : props.fragment ? fragmentColor : blockColor);
  const line = () => (props.dashed ? "dashed" : "solid");
  return (
    <div
      data-cms-mark={props.mark?.tone}
      data-cms-mark-block={props.mark?.block}
      style={{
        position: "fixed",
        left: `${props.rect.left}px`,
        top: `${props.rect.top}px`,
        width: `${props.rect.width}px`,
        height: `${props.rect.height}px`,
        outline: props.strong ? `calc(2px * ${unzoom}) ${line()} ${accent()}` : `calc(1px * ${unzoom}) ${line()} ${accent()}`,
        "outline-offset": props.strong ? `calc(-2px * ${unzoom})` : `calc(-1px * ${unzoom})`,
        "pointer-events": "none",
        "z-index": TOP,
      }}
    >
      <span
        data-cms-overlay-label={props.mark ? "mark" : props.region ? "region" : props.fragment ? "fragment" : "block"}
        style={{
          position: "absolute",
          left: "0",
          top: inside() ? "0" : "-18px",
          transform: `scale(${unzoom})`,
          "transform-origin": inside() ? "left top" : "left bottom",
          height: "18px",
          font,
          "line-height": "18px",
          padding: "0 6px",
          "border-radius": inside() ? "0 0 4px 0" : "4px 4px 0 0",
          "white-space": "nowrap",
          color: props.strong ? onAccent : accent(),
          background: props.strong ? accent() : "var(--cms-overlay-surface, #ffffff)",
          "box-shadow": props.strong ? "none" : `inset 0 0 0 1px ${accent()}`,
        }}
      >
        {props.label}
        {props.children}
      </span>
    </div>
  );
}

/**
 * Outlines the hovered and selected blocks. The boxes are fixed-position and ignore pointer events,
 * and they live outside the page content, so the page's layout and DOM are untouched.
 */
export function Overlay(props: {
  registry: BlockRegistry;
  selected: string | null;
  hovered: string | null;
  drop: DropTarget | null;
  label: (id: string) => string;
  /** Whether a block is a fragment instance. */
  fragment?: (id: string) => boolean;
  /** The instance whose fragment is being edited in place: a frame that stays around it. */
  boundary?: { rect: () => DOMRect | undefined; label: string } | null;
  /** A page's own field under the pointer, marked to be edited in place: outlined with its name (INLINE-1). */
  field?: { rect: () => DOMRect | undefined; label: string } | null;
  /** A layout region under the pointer: outlined as a whole, with a button that opens it for editing in place. */
  region?: { rect: () => DOMRect | undefined; label: string; name: string; edit: () => void } | null;
  /** The blocks a comparison outlines, each in its tone (DIFF-2). */
  marks?: readonly Mark[];
  /** The text being edited in place: outlined around its own box, inside its element's padding (RING-1). */
  editing?: HTMLElement | null;
}) {
  // Block boxes move on scroll, resize and edits. Re-reading them every frame is cheap for two boxes, and only done
  // while something is outlined: with nothing selected or hovered, typing forces no layout (ONE-6).
  const [frame, setFrame] = createSignal(0);
  const outlining = () => !!(props.selected || props.hovered || props.drop || props.boundary || props.region || props.field || props.marks?.length || props.editing);
  createEffect(outlining, (active) => {
    if (!active) return;
    let handle = requestAnimationFrame(function tick() {
      setFrame((count) => count + 1);
      handle = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(handle);
  });
  const rectOf = (id: string | null) => (frame() >= 0 && id ? props.registry.rectOf(id) : undefined);
  // Read again on every frame, as a block's box is: the box takes the latest rect, not the one it was shown with.
  const boundaryRect = () => (frame() >= 0 ? props.boundary?.rect() : undefined);
  const regionRect = () => (frame() >= 0 ? props.region?.rect() : undefined);
  const fieldRect = () => (frame() >= 0 ? props.field?.rect() : undefined);
  const textRect = () => {
    const element = frame() >= 0 ? props.editing : undefined;
    if (!element?.isConnected) return undefined;
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const px = (value: string) => Number.parseFloat(value) || 0;
    const left = box.left + px(style.borderLeftWidth) + px(style.paddingLeft);
    const top = box.top + px(style.borderTopWidth) + px(style.paddingTop);
    const right = box.right - px(style.borderRightWidth) - px(style.paddingRight);
    const bottom = box.bottom - px(style.borderBottomWidth) - px(style.paddingBottom);
    return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
  };

  return (
    <>
      <For each={props.marks ?? []}>{(mark) => <Show when={rectOf(mark.block)}>{(rect) => <Box rect={rect()} label={mark.label} strong mark={mark} />}</Show>}</For>
      <Show when={textRect()}>
        {(rect) => (
          <div
            data-cms-editing-outline=""
            style={{
              position: "fixed",
              left: `${rect().left}px`,
              top: `${rect().top}px`,
              width: `${rect().width}px`,
              height: `${rect().height}px`,
              outline: `calc(1px * ${unzoom}) dashed ${blockColor}`,
              "outline-offset": `calc(1px * ${unzoom})`,
              "pointer-events": "none",
              "z-index": TOP,
            }}
          />
        )}
      </Show>
      <Show when={boundaryRect()}>
        <Box rect={boundaryRect()!} label={props.boundary!.label} strong fragment dashed />
      </Show>
      <Show when={regionRect()}>
        <Box rect={regionRect()!} label={props.region!.label} strong={false} fragment dashed region>
            <button
              type="button"
              data-cms-region-edit=""
              aria-label={`Edit ${props.region!.name.toLowerCase()}`}
              onClick={() => props.region?.edit()}
              style={{
                "margin-left": "6px",
                height: "14px",
                font: "inherit",
                "line-height": "14px",
                "vertical-align": "1px",
                padding: "0 6px",
                border: "0",
                "border-radius": "3px",
                color: onAccent,
                background: fragmentColor,
                cursor: "pointer",
                "pointer-events": "auto",
              }}
            >
              Edit
            </button>
          </Box>
      </Show>
      <Show when={fieldRect()}>
        <Box rect={fieldRect()!} label={props.field!.label} strong={false} />
      </Show>
      <Show when={props.hovered !== props.selected && rectOf(props.hovered)}>
        {(rect) => <Box rect={rect()} label={props.label(props.hovered!)} strong={false} fragment={props.fragment?.(props.hovered!)} />}
      </Show>
      <Show when={rectOf(props.selected)}>{(rect) => <Box rect={rect()} label={props.label(props.selected!)} strong fragment={props.fragment?.(props.selected!)} />}</Show>
      <Show when={props.drop}>
        {(drop) => (
          <div
            data-cms-drop={drop().ok ? "ok" : "refused"}
            title={drop().reason}
            style={{
              position: "fixed",
              left: `${drop().indicator.left}px`,
              top: `${drop().indicator.top}px`,
              width: `${drop().indicator.width}px`,
              height: `${drop().indicator.height}px`,
              background: `color-mix(in srgb, ${drop().ok ? blockColor : danger} 35%, transparent)`,
              outline: `2px solid ${drop().ok ? blockColor : danger}`,
              "border-radius": "2px",
              "pointer-events": "none",
              "z-index": TOP,
            }}
          />
        )}
      </Show>
    </>
  );
}
