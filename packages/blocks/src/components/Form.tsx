import { For, Match, Switch } from "solid-js";
import { HONEYPOT, sentId } from "../forms";

interface FormField {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
}

/**
 * A form that posts to the host's form handler, with no script: the browser validates and sends it, and the
 * redirect that follows shows the thank-you message.
 */
export default function Form(props: { name: string; fields?: FormField[]; submitLabel?: string; sent?: string; action?: string; class?: string; id?: string }) {
  return (
    <form id={props.id} class={["cms-form", props.class]} method="post" action={`${props.action || "/forms"}/${encodeURIComponent(props.name)}`}>
      <p class="cms-form-sent" id={sentId(props.name)} role="status">
        {props.sent || "Thank you. Your message was sent."}
      </p>
      <For each={props.fields ?? []}>
        {(field) => (
          <label data-type={field.type === "checkbox" ? "checkbox" : undefined}>
            <Switch fallback={<span>{field.label}</span>}>
              <Match when={field.type === "checkbox"}>
                <input type="checkbox" name={field.name} required={field.required} />
                <span>{field.label}</span>
              </Match>
            </Switch>
            <Switch>
              <Match when={field.type === "textarea"}>
                <textarea name={field.name} required={field.required} rows={4} />
              </Match>
              <Match when={field.type !== "checkbox"}>
                <input type={field.type === "email" || field.type === "tel" ? field.type : "text"} name={field.name} required={field.required} />
              </Match>
            </Switch>
          </label>
        )}
      </For>
      <label class="cms-form-trap" aria-hidden="true">
        Leave this empty
        <input type="text" name={HONEYPOT} tabindex={-1} autocomplete="off" />
      </label>
      <button class="cms-button" type="submit">
        {props.submitLabel || "Send"}
      </button>
    </form>
  );
}
