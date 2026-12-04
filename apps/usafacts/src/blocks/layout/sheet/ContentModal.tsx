import { editable, isEditing, useSelected } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, createUniqueId, For, Show } from "solid-js";
import { Panel } from "../../../shared/Panel";

interface JumpLink {
  text?: string;
  targetId?: string;
}

/** The footer's id, which a sticky button also hides before (the live site's SITE_FOOTER_ID). */
export const SITE_FOOTER_ID = "site-footer";

/**
 * A button that opens its blocks in a sheet from the side (a modal dialog), with links to sections of the sheet along
 * its top. The button opens and closes it with no script (the invoker commands), and so can any button on the page that
 * names the sheet's id, as Peakaboo collapse's Show more does. A sticky button floats at the bottom of the screen and
 * hides while the section it names, or the footer, is in view: that is all its script does. In the editor the sheet is
 * open while it or a block in it is selected, beside the page rather than over it, so the rest stays selectable
 * (SHEET-1).
 */
export default function ContentModal(props: {
  triggerLabel?: string;
  triggerType?: string;
  stickyButtonVariant?: string;
  hideAnchorId?: string;
  triggerStyle?: string;
  jumplinks?: JumpLink[];
  title?: string;
  modalId?: string;
  position?: string;
  blocks?: JSX.Element;
  id?: string;
  class?: string;
}) {
  const own = createUniqueId();
  const sheet = () => props.modalId?.trim() || `${props.id ?? own}-sheet`;
  const sticky = () => props.triggerType === "stickyButton" || props.triggerType === "stickyBanner";
  const banner = () => props.triggerType === "stickyBanner" || props.stickyButtonVariant === "fullWidth";
  const links = () => (props.jumplinks ?? []).filter((link): link is Required<JumpLink> => Boolean(link.text?.trim() && link.targetId?.trim()));
  const label = () => props.title?.trim() || props.triggerLabel?.trim() || "Sheet";
  const [covered, setCovered] = createSignal(false);
  const selected = useSelected();
  let dialog: HTMLDialogElement | undefined;
  const follow = (open: boolean) => {
    if (!dialog || !isEditing()) return;
    // The attribute, not show(): show() would take the focus from text being typed in place.
    if (open !== dialog.open) dialog.toggleAttribute("open", open);
  };
  createEffect(selected, follow);

  createEffect(
    () => (sticky() && !isEditing() ? props.hideAnchorId?.trim() || SITE_FOOTER_ID : undefined),
    (anchor) => {
    if (!anchor) return;
    const ids = [...new Set([anchor, SITE_FOOTER_ID])];
    const seen = new Map<Element, boolean>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target, entry.isIntersecting);
        setCovered([...seen.values()].some(Boolean));
      },
      { rootMargin: "0px 0px 100px 0px" },
    );
    for (const id of ids) {
      const target = document.getElementById(id);
      if (target) watch.observe(target);
    }
    return () => watch.disconnect();
    },
  );

  // The sticky trigger is live's Button component, whose text is cta-text; the inline one is a plain button.
  const trigger = (look: string, cta = false) => (
    <button type="button" class={["uf-btn uf-modal-trigger", cta && "cta-text"]} data-look={look} command={isEditing() ? undefined : "show-modal"} commandfor={isEditing() ? undefined : sheet()} aria-haspopup="dialog">
      <span data-cms-edit={editable("triggerLabel")}>{props.triggerLabel}</span>
    </button>
  );
  const look = () => (props.triggerStyle === "secondary" ? "outline" : "primary");

  return (
    <div id={props.id} class={["uf-modal-block", props.class]}>
      <Show when={sticky() && !isEditing()} fallback={trigger(look())}>
        <div class="uf-modal-sticky" data-banner={banner() ? "" : undefined} data-hidden={covered() ? "" : undefined}>
          {trigger(look(), true)}
        </div>
      </Show>
        <Panel
          id={sheet()}
          ref={(element: HTMLDialogElement) => (dialog = element)}
          data-editing={isEditing() ? "" : undefined}
          closedby={isEditing() ? "none" : undefined}
          // The close ring closes it on the page; in the editor the selection does.
          onClose={() => follow(selected())}
          side={props.position === "left" ? "left" : "right"}
          width="own"
          closeLook="plain"
          label={label()}
          head={
            links().length > 0 ? (
              <nav class="uf-modal-links" aria-label="Sections">
                <For each={links()}>{(link) => <a class="headlines-s" href={`#${encodeURIComponent(link.targetId.trim())}`}>{link.text}</a>}</For>
              </nav>
            ) : undefined
          }
        >
          <div class="uf-modal-main">
            <div class="uf-modal-body">{props.blocks}</div>
            <span class="uf-modal-fade" aria-hidden="true" />
          </div>
        </Panel>
    </div>
  );
}
