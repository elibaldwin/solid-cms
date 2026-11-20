import { Show, createEffect, createSignal } from "solid-js";

const KEY = "ledger-dismissed";

/** A strip across the top for what is happening now. A reader can close it, and it stays closed for that message. */
export default function BreakingBanner(props: { label: string; message: string; to?: { href: string | null }; class?: string; id?: string }) {
  const [closed, setClosed] = createSignal(false);
  // The server can't know what this reader closed, so the banner is drawn and then put away if they had.
  createEffect(
    () => props.message,
    (message) => {
      if (localStorage.getItem(KEY) === message) setClosed(true);
    },
  );
  const close = () => {
    localStorage.setItem(KEY, props.message);
    setClosed(true);
  };
  return (
    <Show when={!closed()}>
      <div id={props.id} class={["ledger-breaking", props.class]} role="region" aria-label={props.label}>
        <strong class="ledger-breaking-label">{props.label}</strong>
        <Show when={props.to?.href} fallback={<span class="ledger-breaking-message">{props.message}</span>}>
          {(href) => (
            <a class="ledger-breaking-message" href={href()}>
              {props.message}
            </a>
          )}
        </Show>
        <button type="button" class="ledger-breaking-close" aria-label={`Close: ${props.message}`} onClick={close}>
          ×
        </button>
      </div>
    </Show>
  );
}
