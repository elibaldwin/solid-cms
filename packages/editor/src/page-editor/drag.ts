import type { Position } from "@cms/core";
import type { Dragged } from "@cms/solid";
import type { Session } from "./session";

const THRESHOLD = 5;

/**
 * The outline position under a point: before or after a block's row, or into a slot's label. A block whose one slot
 * has no row of its own takes a drop on the middle half of its row, at the end of that slot (OUTLINE-2).
 */
function outlineTargetAt(session: Session, x: number, y: number, dragged: Dragged): (Position & { ok: boolean }) | null {
  const row = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-outline-block], [data-outline-slot]");
  if (!row) return null;
  const slotKey = row.dataset.outlineSlot;
  if (slotKey) {
    const [parent = "", slot = ""] = slotKey.split("/");
    const ok = session.accepts(dragged, { parent, slot });
    session.setOutlineDrop({ key: slotKey, where: "inside", ok });
    return { parent, slot, index: session.slotLength(parent, slot), ok };
  }
  const id = row.dataset.outlineBlock!;
  const inside = row.dataset.outlineInside;
  if (inside && dragged.id !== id) {
    const box = row.getBoundingClientRect();
    const share = (y - box.top) / box.height;
    if (share > 0.25 && share < 0.75) {
      const [parent = "", slot = ""] = inside.split("/");
      const ok = session.accepts(dragged, { parent, slot });
      session.setOutlineDrop({ key: id, where: "inside", ok });
      return { parent, slot, index: session.slotLength(parent, slot), ok };
    }
  }
  const at = session.locate(id);
  if (!at) return null;
  const rect = row.getBoundingClientRect();
  const after = y > rect.top + rect.height / 2;
  const ok = session.accepts(dragged, at);
  session.setOutlineDrop({ key: id, where: after ? "after" : "before", ok });
  return { parent: at.parent, slot: at.slot, index: at.index + (after ? 1 : 0), ok };
}

/**
 * A pointerdown handler that makes an element draggable onto the preview or the outline.
 * The pointer is captured, so the drag keeps reporting while it is over the preview's iframe.
 * A press that doesn't move is left alone and stays a click.
 */
export function startDrag(session: Session, frame: () => HTMLIFrameElement | undefined, dragged: () => Dragged) {
  return (down: PointerEvent) => {
    if (down.button !== 0) return;
    const element = down.currentTarget as HTMLElement;
    const source = dragged();
    let active = false;
    let target: (Position & { ok: boolean }) | null = null;
    element.setPointerCapture(down.pointerId);

    const move = (event: PointerEvent) => {
      if (!active && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < THRESHOLD) return;
      active = true;
      const rect = frame()?.getBoundingClientRect();
      const overPreview = rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (overPreview) {
        session.setOutlineDrop(null);
        // The preview may be drawn zoomed; its own coordinates are not.
        const scale = rect.width / (frame()?.offsetWidth || rect.width);
        target = session.previewTargetAt((event.clientX - rect.left) / scale, (event.clientY - rect.top) / scale, source);
      } else {
        session.clearPreviewDrop();
        target = outlineTargetAt(session, event.clientX, event.clientY, source);
        if (!target) session.setOutlineDrop(null);
      }
    };
    const end = () => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
      window.removeEventListener("keydown", escape, true);
      session.clearPreviewDrop();
      session.setOutlineDrop(null);
      if (!active) return;
      // The click that follows the release belongs to the drag, not to the element.
      element.addEventListener("click", (event) => (event.stopPropagation(), event.preventDefault()), { capture: true, once: true });
      if (target?.ok) session.drop(source, target);
    };
    // SMALL-20: Escape cancels the drag: nothing moves or is added, and the drop marks clear.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !active) return;
      event.preventDefault();
      event.stopPropagation();
      target = null;
      if (element.hasPointerCapture(down.pointerId)) element.releasePointerCapture(down.pointerId);
      end();
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
    window.addEventListener("keydown", escape, true);
  };
}
