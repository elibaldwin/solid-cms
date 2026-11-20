import { For, createSignal } from "solid-js";

// The form handler's side of a post, as @cms/blocks documents it: a field people never see, and the thank-you the
// browser is sent back to. Written here, so the component imports nothing from the CMS (RENDER-1).
const HONEYPOT = "website_url";
const SENT = "form-newsletter-sent";

const EDITIONS = [
  { value: "weekly", label: "Thursday edition", detail: "The week's stories, every Thursday at 7am." },
  { value: "daily", label: "Morning briefing", detail: "Five things to know, every weekday at 6:30am." },
];

/**
 * A sign-up that works without its script: it posts to the newsletter form handler. With it, the reader sees what
 * they are choosing as they choose it.
 */
export default function Newsletter(props: { heading: string; blurb: string; class?: string; id?: string }) {
  const [edition, setEdition] = createSignal("weekly");
  const detail = () => EDITIONS.find((each) => each.value === edition())?.detail ?? "";
  return (
    <form id={props.id} class={["ledger-newsletter", props.class]} method="post" action="/forms/newsletter">
      <h2>{props.heading}</h2>
      <p>{props.blurb}</p>
      <p class="ledger-sent" id={SENT} role="status">
        You're on the list. Check your inbox for a note from us.
      </p>
      <fieldset>
        <legend>Which edition</legend>
        <For each={EDITIONS}>
          {(each) => (
            <label>
              <input type="radio" name="edition" value={each.value} checked={edition() === each.value} onChange={() => setEdition(each.value)} />
              {each.label}
            </label>
          )}
        </For>
      </fieldset>
      <p class="ledger-muted" aria-live="polite">
        {detail()}
      </p>
      <label class="ledger-newsletter-email">
        <span>Email address</span>
        <input type="email" name="email" required autocomplete="email" />
      </label>
      <label class="ledger-trap" aria-hidden="true">
        Leave this empty
        <input type="text" name={HONEYPOT} tabindex={-1} autocomplete="off" />
      </label>
      <button type="submit">Sign up</button>
    </form>
  );
}
