import type { PreviewBridge } from "@cms/solid";
import { IconButton, Menu, type MenuItem } from "@cms/ui";
import { ArrowDown, ArrowUp, CopyPlus, CornerLeftUp, Ellipsis, Trash2 } from "@cms/ui/icons";
import { Show, createEffect, createSignal, type Accessor, untrack } from "solid-js";
import { keysOf } from "../shell/keys";
import type { Session } from "./session";

type Box = { left: number; top: number; width: number; height: number; bar: number; barHeight: number };
const sameBox = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height && a.bar === b.bar && a.barHeight === b.barHeight);

/** The selected block's actions, drawn over it on the canvas and following it as the preview scrolls, resizes and changes. */
export function BlockToolbar(props: { session: Session; bridge: Accessor<PreviewBridge | undefined>; frame: () => HTMLIFrameElement | undefined; stage: () => HTMLDivElement | undefined; menu: () => MenuItem[] }) {
  // One session for the component's life.
  const session = untrack(() => props.session);
  const state = session.state;
  let toolbar: HTMLDivElement | undefined;
  // The selected block's box, in the canvas stage's coordinates.
  const [box, setBox] = createSignal<Box | null>(null);
  // Read every frame, but only while a block is selected: with nothing selected, typing forces no layout (ONE-6).
  createEffect(
    () => state.selected,
    (selected) => {
      if (!selected) {
        setBox(null);
        return;
      }
      let handle = requestAnimationFrame(function tick() {
        const frame = props.frame();
        const stage = props.stage();
        const inPreview = props.bridge()?.rectOf(selected);
        const frameBox = frame?.getBoundingClientRect();
        const stageBox = stage?.getBoundingClientRect();
        // The preview may be drawn zoomed: its boxes are in its own pixels, the stage's in the editor's.
        const zoom = frame && frameBox && frame.offsetWidth > 0 ? frameBox.width / frame.offsetWidth : 1;
        const next =
          inPreview && frameBox && stageBox
            ? {
                left: inPreview.left * zoom + frameBox.left - stageBox.left + (stage?.scrollLeft ?? 0),
                top: inPreview.top * zoom + frameBox.top - stageBox.top + (stage?.scrollTop ?? 0),
                width: inPreview.width * zoom,
                height: inPreview.height * zoom,
                // The toolbar's own size, so it can be kept whole beside a block narrower than it, and above one with room.
                bar: toolbar?.offsetWidth ?? 0,
                barHeight: toolbar?.offsetHeight ?? 0,
              }
            : null;
        if (!sameBox(next, box())) setBox(next);
        handle = requestAnimationFrame(tick);
      });
      return () => cancelAnimationFrame(handle);
    },
  );
  // Only what is measured is set here; the stylesheet places the toolbar from it, with the gaps from tokens (TEST-4).
  const style = () => {
    const at = box();
    if (!at) return undefined;
    return {
      "--block-top": `${at.top}px`,
      "--block-right": `${at.left + at.width}px`,
      "--bar-width": `${at.bar}px`,
      "--bar-height": `${at.barHeight}px`,
      "--scrolled": `${props.stage()?.scrollTop ?? 0}px`,
    };
  };
  // Above the block when the toolbar fits between it and the top of what is in view, otherwise inside its top edge.
  const place = () => {
    const at = box();
    return at && at.top - (props.stage()?.scrollTop ?? 0) >= at.barHeight ? "above" : "inside";
  };
  const visible = () => {
    const at = box();
    const scrolled = props.stage()?.scrollTop ?? 0;
    return !!at && at.top + at.height > scrolled && at.top < scrolled + (props.stage()?.clientHeight ?? 0);
  };
  return (
    <Show when={state.selected && visible()}>
      <div class="cms-block-toolbar" role="toolbar" aria-label="Block actions" data-place={place()} style={style()} ref={toolbar}>
        <IconButton size="sm" icon={CornerLeftUp} label="Select parent" disabled={!session.locate(state.selected!)?.parent} onClick={() => session.selectParent()} />
        <IconButton size="sm" icon={ArrowUp} label="Move up" disabled={!session.canMove(-1)} onClick={() => session.moveBy(-1)} />
        <IconButton size="sm" icon={ArrowDown} label="Move down" disabled={!session.canMove(1)} onClick={() => session.moveBy(1)} />
        <IconButton size="sm" icon={CopyPlus} label="Duplicate" shortcut={keysOf("duplicate")} onClick={() => session.duplicate()} />
        <IconButton size="sm" icon={Trash2} label="Delete" shortcut={keysOf("remove")} onClick={() => session.remove()} />
        <Menu label="More block actions" placement="bottom-end" items={props.menu()} trigger={(trigger) => <IconButton size="sm" icon={Ellipsis} label="More" {...trigger} />} />
      </div>
    </Show>
  );
}
