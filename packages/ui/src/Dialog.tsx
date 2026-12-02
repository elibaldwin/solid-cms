import type { JSX } from "@solidjs/web";
import { Show, children, createEffect, createUniqueId } from "solid-js";
import { X } from "lucide";
import { IconButton } from "./Button";

/**
 * A modal dialog on the platform's <dialog>: the rest of the page is inert, focus is trapped and returns to
 * where it was, and Escape closes it. The content is created when it opens.
 */
export function Dialog(props: {
  open: boolean;
  onClose: () => void;
  /** Called once the dialog has closed and focus is back where it was. The place to act on what was chosen in it. */
  onClosed?: () => void;
  title: string;
  description?: string;
  size?: "sm" | "md" | "lg" | "xl";
  /** Buttons for the bottom edge, primary action last. */
  footer?: JSX.Element;
  class?: string;
  children?: JSX.Element;
}) {
  const id = createUniqueId();
  let dialog: HTMLDialogElement | undefined;
  const footer = children(() => props.footer);
  createEffect(
    () => props.open,
    (open) => {
      if (!dialog || open === dialog.open) return;
      if (open) dialog.showModal();
      else dialog.close();
    },
  );
  return (
    <dialog
      ref={(element) => {
        dialog = element;
        element.addEventListener("cancel", (event) => {
          event.preventDefault();
          props.onClose();
        });
        element.addEventListener("close", () => props.onClosed?.());
        // A click on the backdrop lands on the dialog element itself.
        element.addEventListener("click", (event) => event.target === element && props.onClose());
      }}
      class={["cms-dialog", "cms-ui", props.class]}
      data-size={props.size ?? "md"}
      aria-labelledby={`${id}-title`}
      aria-describedby={props.description ? `${id}-description` : undefined}
    >
      <Show when={props.open}>
        <div class="cms-dialog-body">
          <header class="cms-dialog-header">
            <div>
              <h2 class="cms-h2" id={`${id}-title`}>
                {props.title}
              </h2>
              <Show when={props.description}>
                <p class="cms-muted" id={`${id}-description`}>
                  {props.description}
                </p>
              </Show>
            </div>
            <IconButton icon={X} label="Close" onClick={() => props.onClose()} />
          </header>
          <div class="cms-dialog-content">{props.children}</div>
          <Show when={footer()}>
            <footer class="cms-dialog-footer">{footer()}</footer>
          </Show>
        </div>
      </Show>
    </dialog>
  );
}
