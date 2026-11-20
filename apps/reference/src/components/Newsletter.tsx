import { Show, createSignal } from "solid-js";

export default function Newsletter(props: { heading: string; class?: string; id?: string }) {
  const [email, setEmail] = createSignal("");
  const [sent, setSent] = createSignal(false);
  return (
    <form
      id={props.id} class={props.class}
      onSubmit={(event) => {
        event.preventDefault();
        setSent(true);
      }}
    >
      <h2>{props.heading}</h2>
      <Show when={sent()} fallback={<p>No spam, ever.</p>}>
        <p role="status">Thanks, {email()}!</p>
      </Show>
      <input type="email" aria-label="Email" required value={email()} onInput={(event) => setEmail(event.currentTarget.value)} />
      <button type="submit">Subscribe</button>
    </form>
  );
}
