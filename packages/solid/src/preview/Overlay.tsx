import { Show, createSignal, onSettled } from "solid-js";
import type { BlockRegistry } from "./registry";

function Box(props: { rect: DOMRect; label: string; strong: boolean }) {
  return (
    <div
      style={{
        position: "fixed",
        left: `${props.rect.left}px`,
        top: `${props.rect.top}px`,
        width: `${props.rect.width}px`,
        height: `${props.rect.height}px`,
        outline: props.strong ? "2px solid #2563eb" : "1px dashed #60a5fa",
        "outline-offset": "-1px",
        "pointer-events": "none",
        "z-index": "2147483647",
      }}
    >
      <span
        style={{
          position: "absolute",
          left: "0",
          top: "-18px",
          font: "11px/16px system-ui, sans-serif",
          padding: "0 4px",
          color: "white",
          background: props.strong ? "#2563eb" : "#60a5fa",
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
export function Overlay(props: { registry: BlockRegistry; selected: string | null; hovered: string | null; label: (id: string) => string }) {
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
    </>
  );
}
