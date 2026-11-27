import { Show } from "solid-js";
import { AsideView, CollapsedView, DEFAULT_DESCRIPTION, DEFAULT_TITLE, DEFAULT_TOGGLE, listOf, shown, type EmailList } from "./newsletter";

/** One line that opens the ask (QUIET-3), clear or filled; or, as an aside, the ask itself beside the text. */
export default function InlineNewsletterCollapsed(props: {
  emailList?: EmailList;
  variant?: string;
  title?: string;
  description?: string;
  toggleText?: string;
  greyBackground?: boolean;
  modalTitle?: string;
  modalDescription?: string;
  subscribeDisclaimer?: string;
  id?: string;
  class?: string;
}) {
  const list = () => listOf(props.emailList);
  return (
    <Show
      when={props.variant === "Aside"}
      fallback={
        <CollapsedView
          id={props.id}
          class={props.class}
          look={props.variant === "Fill" ? "fill" : "clear"}
          grey={props.variant === "Fill" && props.greyBackground}
          toggle={shown(undefined, "toggleText", props.toggleText, DEFAULT_TOGGLE)}
          title={shown(list()?.title, "modalTitle", props.modalTitle, DEFAULT_TITLE)}
          description={shown(list()?.description, "modalDescription", props.modalDescription, DEFAULT_DESCRIPTION)}
          disclaimer={props.subscribeDisclaimer}
        />
      }
    >
      <AsideView
        id={props.id}
        class={props.class}
        spaced
        title={shown(list()?.title, "title", props.title, DEFAULT_TITLE)}
        description={shown(list()?.description, "description", props.description, DEFAULT_DESCRIPTION)}
      />
    </Show>
  );
}
