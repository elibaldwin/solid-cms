import type { JSX } from "@solidjs/web";
import { Show, omit } from "solid-js";
import { CloseHead, Dialog } from "./Dialog";

/**
 * The live side panel (modal.tsx with ModalCloseHeader): a dialog against one side, 520 px from md up, its close ring in
 * the top corner. On a phone it is a sheet with rounded top corners; `fit` makes it as tall as what it holds
 * (wrapContent), `phoneFull` the whole screen. `width="own"` leaves the width to the panel's own class (the content
 * modal, the phone menu); `head` puts something beside the close (the content modal's links), and `headless`
 * leaves the head to the panel (explain this chart, which closes from two places).
 */
export function Panel(
  props: Omit<JSX.DialogHtmlAttributes<HTMLDialogElement>, "children"> & {
    id: string;
    side?: "left" | "right";
    fit?: boolean;
    phoneFull?: boolean;
    width?: "panel" | "own";
    label?: string;
    labelledby?: string;
    head?: JSX.Element;
    headless?: boolean;
    headClass?: string;
    closeLook?: "ring" | "plain";
    children: JSX.Element;
  },
): JSX.Element {
  const rest = omit(props, "id", "side", "fit", "phoneFull", "width", "label", "labelledby", "head", "headless", "headClass", "closeLook", "class", "children");
  return (
    <Dialog
      {...rest}
      id={props.id}
      class={["uf-modal", props.width === "own" ? undefined : "uf-panel", props.class]}
      data-side={props.side}
      data-size={props.width === "own" ? undefined : "panel"}
      data-fit={props.fit ? "" : undefined}
      data-phone={props.phoneFull ? "full" : undefined}
      aria-label={props.label}
      aria-labelledby={props.labelledby}
    >
      <Show when={!props.headless}>
        <CloseHead for={props.id} class={props.headClass ?? (props.width === "own" ? undefined : "uf-panel-head")} look={props.closeLook === "plain" ? undefined : "ring"}>
          {props.head}
        </CloseHead>
      </Show>
      {props.children}
    </Dialog>
  );
}
