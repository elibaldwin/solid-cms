import { NumberInput, Select } from "@cms/ui";
import type { JSX } from "@solidjs/web";
import { For, createEffect, createMemo, createSignal, onSettled } from "solid-js";
import type { FrameProps } from "./preview";
import type { Session } from "./session";
import { MIN_HEIGHT, ZOOMS, activeBreakpoint, scaleFor, snapWidth, type Breakpoint, type Zoom } from "./viewport";

const RULER_STEP = 100;

/**
 * The preview and what sizes it: a readout that can be typed into, a ruler marking each breakpoint,
 * handles on the frame's edges, and zoom. The frame always has its true CSS width, so the page's media
 * queries are right; zoom only scales how it is drawn.
 */
export function Canvas(props: {
  session: Session;
  /** The preview frame, drawn at the canvas's size and scale. */
  Frame: (props: FrameProps) => JSX.Element;
  /** The preview's devices and sizes, before its width (BAR-2). */
  devices?: JSX.Element;
  /** More controls for the preview, after its size. */
  tools?: JSX.Element;
  /** The preview's color scheme, before the zoom. */
  schemes?: JSX.Element;
  breakpoints: readonly Breakpoint[];
  /** The preview's color scheme, resolved to light or dark. */
  scheme: "light" | "dark";
  onStage: (stage: HTMLDivElement) => void;
  /** A click on the stage around the preview, outside the device: it selects nothing, as Escape does (PROTO-4). */
  onBackground?: () => void;
  /** Told the scale the preview is drawn at, whenever it changes. */
  onScale?: (scale: number) => void;
  /** Drawn over the stage: the block toolbar. */
  children?: JSX.Element;
}) {
  const state = () => props.session.state;
  const [room, setRoom] = createSignal({ width: 0, height: 0 });
  let stage: HTMLDivElement | undefined;
  onSettled(() => {
    if (!stage) return;
    // The room inside the stage's padding, which the stylesheet sets from a token.
    const measure = () => {
      if (!stage) return;
      const box = getComputedStyle(stage);
      setRoom({ width: stage.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight), height: stage.clientHeight - parseFloat(box.paddingTop) - parseFloat(box.paddingBottom) });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    measure();
    return () => observer.disconnect();
  });

  const scale = createMemo(() => scaleFor(state().zoom, state().viewport, room()));
  createEffect(scale, (current) => {
    props.onScale?.(current);
  });
  // Without a set height the frame is as tall as the stage has room for.
  const height = createMemo(() => state().viewport.height ?? Math.max(MIN_HEIGHT, Math.floor(room().height / scale())));
  // The breakpoint whose rules are the widest in force at the preview's width; the one being edited may be narrower.
  const inForce = () => activeBreakpoint(props.breakpoints, state().viewport.width);
  const active = () => {
    const at = props.breakpoints.findIndex((breakpoint) => breakpoint.name === inForce());
    return { from: at < 0 ? 0 : props.breakpoints[at]!.min, to: Math.min(props.breakpoints[at + 1]?.min ?? Infinity, state().viewport.width) };
  };

  /** Dragging an edge. The frame is centered, so its width grows on both sides of the pointer's movement. */
  const drag = (axis: "width" | "height" | "both") => (down: PointerEvent) => {
    if (down.button !== 0) return;
    down.preventDefault();
    const handle = down.currentTarget as HTMLElement;
    const start = { x: down.clientX, y: down.clientY, width: state().viewport.width, height: height(), scale: scale() };
    handle.setPointerCapture(down.pointerId);
    handle.dataset.dragging = "";
    const move = (event: PointerEvent) => {
      const width = start.width + ((event.clientX - start.x) * 2) / start.scale;
      props.session.setViewport({
        ...(axis !== "height" ? { width: event.altKey ? width : snapWidth(props.breakpoints, width) } : {}),
        ...(axis !== "width" ? { height: start.height + (event.clientY - start.y) / start.scale } : {}),
      });
    };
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
  const nudge = (axis: "width" | "height") => (event: KeyboardEvent) => {
    const step = event.shiftKey ? 50 : 10;
    const grow = axis === "width" ? event.key === "ArrowRight" : event.key === "ArrowDown";
    const shrink = axis === "width" ? event.key === "ArrowLeft" : event.key === "ArrowUp";
    if (!grow && !shrink) return;
    event.preventDefault();
    const from = axis === "width" ? state().viewport.width : height();
    props.session.setViewport({ [axis]: from + (grow ? step : -step) });
  };
  const zoomLabel = (zoom: Zoom) => (zoom === "fit" ? `Fit (${Math.round(scale() * 100)}%)` : `${Math.round(zoom * 100)}%`);

  return (
    <>
      <div class="cms-canvas-bar">
        {props.devices}
        <div class="cms-size" role="group" aria-label="Preview size">
          <NumberInput size="sm" label="Preview width" leading="W" value={state().viewport.width} min={240} max={3840} onChange={(width) => width !== undefined && props.session.setViewport({ width })} />
          <span class="cms-muted" aria-hidden="true">
            ×
          </span>
          <NumberInput
            size="sm"
            label="Preview height"
            leading="H"
            placeholder="auto"
            value={state().viewport.height ?? undefined}
            min={240}
            max={3840}
            onChange={(next) => props.session.setViewport({ height: next ?? null })}
          />
          <span class="cms-size-breakpoint cms-muted">{inForce() ? `${inForce()} · ${active().from}px and up` : "Base · every width"}</span>
        </div>
        <div class="cms-canvas-view">
          {props.tools}
          {props.schemes}
          <Select size="sm" aria-label="Zoom" class="cms-zoom" value={String(state().zoom)} onChange={(event) => props.session.setZoom(event.currentTarget.value === "fit" ? "fit" : Number(event.currentTarget.value))}>
            <For each={ZOOMS}>{(zoom) => <option value={String(zoom)}>{zoomLabel(zoom)}</option>}</For>
          </Select>
        </div>
      </div>
      <div
        ref={(element) => {
          stage = element;
          props.onStage(element);
        }}
        class="cms-canvas-stage"
        onClick={(event) => {
          const target = event.target as Element;
          if (target === event.currentTarget || target.classList.contains("cms-device-column")) props.onBackground?.();
        }}
      >
        <div class="cms-device-column" style={{ width: `${Math.round(state().viewport.width * scale())}px` }}>
          <div class="cms-ruler" style={{ "--cms-ruler-step": `${RULER_STEP * scale()}px` }}>
            <span class="cms-ruler-active" style={{ left: `${active().from * scale()}px`, width: `${Math.max(0, active().to - active().from) * scale()}px` }} />
            <For each={props.breakpoints.filter((breakpoint) => breakpoint.min <= state().viewport.width)}>
              {(breakpoint) => (
                <button
                  type="button"
                  class="cms-ruler-mark"
                  aria-label={`Resize to ${breakpoint.name}, ${breakpoint.min}px`}
                  aria-pressed={state().viewport.width === breakpoint.min ? "true" : "false"}
                  data-edited={state().breakpoint === breakpoint.name ? "" : undefined}
                  style={{ left: `${breakpoint.min * scale()}px` }}
                  onClick={() => props.session.setViewport({ width: breakpoint.min })}
                >
                  {breakpoint.name}
                </button>
              )}
            </For>
          </div>
          <div class="cms-device" data-scheme={props.scheme} data-shaped={state().viewport.height ? "" : undefined} style={{ height: `${Math.round(height() * scale())}px` }}>
            <props.Frame class="cms-canvas-frame" title="Preview" width={state().viewport.width} height={height()} scale={scale()} />
            <div
              class="cms-device-handle"
              data-edge="right"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize preview width"
              aria-valuenow={state().viewport.width}
              aria-valuemin={240}
              aria-valuemax={3840}
              tabindex={0}
              onPointerDown={drag("width")}
              onKeyDown={nudge("width")}
            />
            <div
              class="cms-device-handle"
              data-edge="bottom"
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize preview height"
              aria-valuenow={height()}
              aria-valuemin={240}
              aria-valuemax={3840}
              tabindex={0}
              onPointerDown={drag("height")}
              onKeyDown={nudge("height")}
              onDblClick={() => props.session.setViewport({ height: null })}
            />
            <div class="cms-device-handle" data-edge="corner" aria-hidden="true" onPointerDown={drag("both")} />
          </div>
        </div>
        {props.children}
      </div>
    </>
  );
}
