import { editable } from "@cms/solid/edit";
import { createSignal, For, Show } from "solid-js";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

export interface ContactProps {
  headline?: string;
  description?: string;
  background?: string;
  nameFieldLabel?: string;
  emailFieldLabel?: string;
  messageFieldLabel?: string;
  additionalFields?: { displayName?: string; longText?: boolean }[];
  buttonText?: string;
  id?: string;
  class?: string;
}

export const CONTACT_OFF = "The contact form is off in this demo. Nothing was sent.";
const MAX_FIELDS = 20;

/** A field with its label inside the box, which moves up once the field has a value or the focus. */
function Field(props: { label: string; prop?: string; name: string; type?: string; autocomplete?: string; required?: boolean; long?: boolean }) {
  return (
    <label class="uf-field">
      <Show
        when={props.long}
        fallback={<input class="uf-field-control body-md" type={props.type ?? "text"} name={props.name} autocomplete={props.autocomplete} required={props.required} placeholder=" " />}
      >
        <textarea class="uf-field-control body-md" name={props.name} required={props.required} rows={3} placeholder=" " />
      </Show>
      <span class="uf-field-label body-sm" data-cms-edit={props.prop ? editable(props.prop) : undefined}>
        {props.label}
      </span>
    </label>
  );
}

/**
 * The contact form (QUIET-3): its headline and text beside the fields from lg up. The fields must be filled as on the
 * live site, and submitting then says the form is off in this demo and sends nothing. Before its script runs, a "dialog"
 * form outside a dialog does nothing at all, so no request is made either way.
 */
export function ContactView(props: ContactProps & { layout: "basic" | "article" }) {
  const [sent, setSent] = createSignal(false);
  const fields = () => (props.additionalFields ?? []).slice(0, MAX_FIELDS);
  return (
    <LayoutGrid as="section" id={props.id} class={["uf-contact", props.class]} data-background={props.background === "grey" || props.background === "magenta" ? props.background : undefined} data-layout={props.layout}>
      <div class="uf-contact-inner">
        <div class="uf-contact-text">
          <h2 class="uf-contact-headline display-2" data-cms-edit={editable("headline")}>
            {props.headline?.trim() || "Contact us"}
          </h2>
          <Show when={props.description?.trim()}>
            <p class="uf-contact-description body-md" data-cms-edit={editable("description")}>
              {props.description!.trim()}
            </p>
          </Show>
        </div>
        <form
          class="uf-contact-form"
          method="dialog"
          onSubmit={(event) => {
            event.preventDefault();
            setSent(true);
          }}
        >
          <div class="uf-contact-fields">
            <Field label={props.nameFieldLabel?.trim() || "Name"} prop="nameFieldLabel" name="name" autocomplete="name" required />
            <Field label={props.emailFieldLabel?.trim() || "Email"} prop="emailFieldLabel" name="email" type="email" autocomplete="email" required />
            <Field label={props.messageFieldLabel?.trim() || "Message"} prop="messageFieldLabel" name="message" required long />
            <For each={fields()}>
              {(field, index) => <Field label={field.displayName?.trim() || "More"} prop={`additionalFields.${index()}.displayName`} name={`field-${index()}`} long={field.longText} />}
            </For>
          </div>
          <div class="uf-contact-send">
            <button type="submit" class="uf-btn cta-text" data-look={props.background === "magenta" ? "white-on-brand" : "primary"}>
              <span data-cms-edit={editable("buttonText")}>{props.buttonText?.trim() || "Send"}</span>
            </button>
            <p class="uf-contact-off body-sm" role="status">
              {sent() ? CONTACT_OFF : ""}
            </p>
          </div>
        </form>
      </div>
    </LayoutGrid>
  );
}
