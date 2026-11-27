import type { JSX } from "@solidjs/web";
import { Show, omit } from "solid-js";
import { Icon } from "../../icons/Icon";

/**
 * The frame every dialog here is drawn in (SHARE-3): the dialog element, closed by Escape or a press outside, under the
 * one class the motion, the page's scroll lock and the closing polyfill know (motion.css, motion.ts). What a dialog
 * looks like is its kind's: Panel, FloatModal or Lightbox.
 */
export function Dialog(props: JSX.DialogHtmlAttributes<HTMLDialogElement>): JSX.Element {
  const rest = omit(props, "class", "closedby", "children");
  return (
    <dialog {...rest} class={["uf-dialog", props.class]} closedby={props.closedby ?? "any"}>
      {props.children}
    </dialog>
  );
}

/** A dialog's close: the dialog named, or, with none, the one it is in. In the round ring live's panels draw, or plain. */
export function CloseButton(props: { for?: string; look?: "ring"; label?: string; class?: string }): JSX.Element {
  const button = (submit: boolean) => (
    <button type={submit ? "submit" : "button"} class={props.class ?? "uf-modal-close"} data-look={props.look} command={submit ? undefined : "close"} commandfor={submit ? undefined : props.for} aria-label={props.label ?? "Close"}>
      <Icon name="close-16" />
    </button>
  );
  return (
    <Show when={props.for} fallback={<form method="dialog">{button(true)}</form>}>
      {button(false)}
    </Show>
  );
}

/** The head row of a side panel: what it holds on the left (its links, or nothing), its close on the right. */
export function CloseHead(props: { for: string; class?: string; look?: "ring"; label?: string; children?: JSX.Element }): JSX.Element {
  return (
    <div class={["uf-modal-head", props.class]}>
      {props.children ?? <span />}
      <CloseButton for={props.for} look={props.look} label={props.label} />
    </div>
  );
}

/** The floating modal (live's search and its floating video player): a card over the page, fading in place. */
export function FloatModal(props: JSX.DialogHtmlAttributes<HTMLDialogElement> & { label: string }): JSX.Element {
  const rest = omit(props, "label", "children");
  return (
    <Dialog {...rest} aria-label={props.label}>
      {props.children}
    </Dialog>
  );
}

/** The video lightbox: the screen dark behind the video, closed by its own close or a press on the dark. */
export function Lightbox(props: Omit<JSX.DialogHtmlAttributes<HTMLDialogElement>, "onClick"> & { label: string; ref?: (element: HTMLDialogElement) => void }): JSX.Element {
  let element: HTMLDialogElement | undefined;
  const rest = omit(props, "label", "ref", "children");
  return (
    <Dialog
      {...rest}
      ref={(made: HTMLDialogElement) => {
        element = made;
        props.ref?.(made);
      }}
      closedby="closerequest"
      aria-label={props.label}
      onClick={(event: MouseEvent) => {
        if (event.target === element) element.close();
      }}
    >
      {props.children}
    </Dialog>
  );
}
