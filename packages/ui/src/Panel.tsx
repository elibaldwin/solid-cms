import type { JSX } from "@solidjs/web";
import { tokenPx } from "./floating";

/**
 * A side panel whose width the user sets by dragging its inner edge, or with the arrow keys on that edge.
 * Collapsed, it takes no room and its content can't be reached; the caller provides the control that brings it back.
 */
export function Panel(props: {
  side: "left" | "right";
  label: string;
  /** Width in px. */
  size: number;
  onResize: (size: number) => void;
  collapsed?: boolean;
  /** Double-clicking the edge asks to collapse. */
  onCollapse?: () => void;
  min?: number;
  max?: number;
  class?: string;
  children: JSX.Element;
}) {
  const min = () => props.min ?? tokenPx("--cms-panel-min", 220);
  const max = () => props.max ?? tokenPx("--cms-panel-max", 480);
  const clamp = (size: number) => Math.round(Math.min(max(), Math.max(min(), size)));
  const direction = () => (props.side === "left" ? 1 : -1);

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    const startX = event.clientX;
    const startSize = props.size;
    const sign = direction();
    handle.setPointerCapture(event.pointerId);
    handle.dataset.dragging = "";
    const move = (moved: PointerEvent) => props.onResize(clamp(startSize + (moved.clientX - startX) * sign));
    const end = () => {
      delete handle.dataset.dragging;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = (event.shiftKey ? 10 : 1) * tokenPx("--cms-space-4", 16);
    const delta = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
    if (event.key === "Home") props.onResize(min());
    else if (event.key === "End") props.onResize(max());
    else if (delta !== 0) props.onResize(clamp(props.size + delta * direction()));
    else return;
    event.preventDefault();
  };

  return (
    <aside
      class={["cms-panel", props.class]}
      data-side={props.side}
      data-collapsed={props.collapsed ? "" : undefined}
      aria-label={props.label}
      inert={props.collapsed}
      style={{ width: props.collapsed ? "0px" : `${props.size}px` }}
    >
      <div class="cms-panel-content">{props.children}</div>
      <div
        class="cms-panel-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${props.label}`}
        aria-valuenow={props.size}
        aria-valuemin={min()}
        aria-valuemax={max()}
        tabindex={0}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        onDblClick={() => props.onCollapse?.()}
      />
    </aside>
  );
}
