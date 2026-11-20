import { Show, createSignal } from "solid-js";

/** Sharing without anyone else's script: the address copied, or put in an email. */
export default function ShareMenu(props: { label: string; class?: string; id?: string }) {
  const [open, setOpen] = createSignal(false);
  const [address, setAddress] = createSignal("");
  const [said, setSaid] = createSignal("");
  const toggle = () => {
    setAddress(location.href.split("#")[0] ?? "");
    setSaid("");
    setOpen((value) => !value);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address());
      setSaid("Link copied.");
    } catch {
      setSaid("Copying isn't allowed here. Select the address above to copy it.");
    }
  };
  const mail = () => `mailto:?subject=${encodeURIComponent(document.title)}&body=${encodeURIComponent(address())}`;
  return (
    <div id={props.id} class={["ledger-share", props.class]}>
      <button type="button" class="ledger-share-toggle" aria-expanded={open() ? "true" : "false"} aria-controls="ledger-share-panel" onClick={toggle}>
        {props.label}
      </button>
      <Show when={open()}>
        <div class="ledger-share-panel" id="ledger-share-panel">
          <input class="ledger-share-address" readonly aria-label="This story's address" value={address()} />
          <ul>
            <li>
              <button type="button" onClick={() => void copy()}>
                Copy link
              </button>
            </li>
            <li>
              <a href={mail()}>Send by email</a>
            </li>
          </ul>
          <p role="status" class="ledger-muted">
            {said()}
          </p>
        </div>
      </Show>
    </div>
  );
}
