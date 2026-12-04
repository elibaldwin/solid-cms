import { editable } from "@cms/solid/edit";
import { Show } from "solid-js";
import { publicHref } from "../../../shared/links";
import { Icon } from "../../../icons/Icon";

interface Props {
  text?: string;
  buttonText?: string;
  buttonUrl?: string;
  openInNewWindow?: boolean;
  id?: string;
  class?: string;
}

function Content(props: { card: Props; link: boolean }) {
  return (
    <>
      <span class="uf-wide-callout-stripe" aria-hidden="true" />
      <span class="uf-wide-callout-body">
        <span class="uf-wide-callout-text display-2" data-cms-edit={editable("text")}>
          {props.card.text}
        </span>
        <Show when={props.link}>
          <span class="uf-btn cta-text" data-look="white">
            <span data-cms-edit={editable("buttonText")}>{props.card.buttonText}</span>
            <Icon name="arrow-right-full" class="uf-btn-icon" />
          </span>
        </Show>
      </span>
    </>
  );
}

/** A wide grey card with a magenta stripe, its line large, and a button: the whole card is the link when it has one. */
export default function WideCalloutCard(props: Props) {
  const link = () => Boolean(props.buttonText?.trim() && props.buttonUrl?.trim());
  return (
    <Show
      when={link()}
      fallback={
        <div id={props.id} class={["uf-wide-callout", props.class]}>
          <Content card={props} link={false} />
        </div>
      }
    >
      <a
        id={props.id}
        class={["uf-wide-callout", props.class]}
        href={publicHref(props.buttonUrl?.trim())}
        target={props.openInNewWindow ? "_blank" : undefined}
        rel={props.openInNewWindow ? "noopener" : undefined}
      >
        <Content card={props} link />
      </a>
    </Show>
  );
}
