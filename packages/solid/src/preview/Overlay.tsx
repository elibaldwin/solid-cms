import { Show, createSignal, onSettled } from "solid-js";
import type { DropTarget } from "./dropTarget";
import type { BlockRegistry } from "./registry";

// The overlay sits in the site's document, so it can't use the editor's stylesheet. The editor sends its theme
// as custom properties on the overlay's host element (`setTheme` on the bridge); these are the fallbacks.
const accent = "var(--cms-overlay-accent, #2f5fe0)";
const onAccent = "var(--cms-overlay-accent-contrast, #ffffff)";
const danger = "var(--cms-overlay-danger, #c4302b)";
const font = "var(--cms-overlay-font, 500 11px/16px system-ui, sans-serif)";
const TOP = "2147483647";
// The editor may draw the preview zoomed. It sends the inverse, so labels and outlines stay the same size on screen.
const unzoom = "var(--cms-overlay-unzoom, 1)";

function Box(props: { rect: DOMRect; label: string; strong: boolean }) {
  // The label sits above the block, or just inside it when the block touches the top of the viewport.
  const inside = () => props.rect.top < 18;
  return (
    <div
      style={{
        position: "fixed",
        left: `${props.rect.left}px`,
        top: `${props.rect.top}px`,
        width: `${props.rect.width}px`,
        height: `${props.rect.height}px`,
        outline: props.strong ? `calc(2px * ${unzoom}) solid ${accent}` : `calc(1px * ${unzoom}) solid ${accent}`,
        "outline-offset": props.strong ? `calc(-2px * ${unzoom})` : `calc(-1px * ${unzoom})`,
        "pointer-events": "none",
        "z-index": TOP,
      }}
    >
      <span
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
          color: props.strong ? onAccent : accent,
          background: props.strong ? accent : "var(--cms-overlay-surface, #ffffff)",
          "box-shadow": props.strong ? "none" : `inset 0 0 0 1px ${accent}`,
        }}
      >
        {props.label}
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
}) {
  // Block boxes move on scroll, resize and edits. Re-reading them every frame is cheap for two boxes.
  const [frame, setFrame] = createSignal(0);
  onSettled(() => {
    let handle = requestAnimationFrame(function tick() {
      setFrame((count) => count + 1);
      handle = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(handle);
  });
  const rectOf = (id: string | null) => (frame() >= 0 && id ? props.registry.rectOf(id) : undefined);

  return (
    <>
      <Show when={props.hovered !== props.selected && rectOf(props.hovered)}>
        {(rect) => <Box rect={rect()} label={props.label(props.hovered!)} strong={false} />}
      </Show>
      <Show when={rectOf(props.selected)}>{(rect) => <Box rect={rect()} label={props.label(props.selected!)} strong />}</Show>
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
              background: `color-mix(in srgb, ${drop().ok ? accent : danger} 35%, transparent)`,
              outline: `2px solid ${drop().ok ? accent : danger}`,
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
