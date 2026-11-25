import type { JSX } from "@solidjs/web";
import { Icon } from "../../icons/Icon";

/**
 * The live side panel (modal.tsx with ModalCloseHeader): a dialog against one side, 520 px from md up, its close ring in
 * the top corner. On a phone it is a sheet with rounded top corners; `fit` makes it as tall as what it holds
 * (wrapContent), `phoneFull` the whole screen. One frame for every panel, so they agree.
 */
export function Panel(props: {
  id: string;
  side: "left" | "right";
  fit?: boolean;
  phoneFull?: boolean;
  label?: string;
  labelledby?: string;
  class?: string;
  children: JSX.Element;
}): JSX.Element {
  return (
    <dialog
      id={props.id}
      class={["uf-modal uf-panel", props.class]}
      data-side={props.side}
      data-size="panel"
      data-fit={props.fit ? "" : undefined}
      data-phone={props.phoneFull ? "full" : undefined}
      closedby="any"
      aria-label={props.label}
      aria-labelledby={props.labelledby}
    >
      <div class="uf-modal-head uf-panel-head">
        <span />
        <button type="button" class="uf-modal-close" data-look="ring" command="close" commandfor={props.id} aria-label="Close">
          <Icon name="close-16" />
        </button>
      </div>
      {props.children}
    </dialog>
  );
}
