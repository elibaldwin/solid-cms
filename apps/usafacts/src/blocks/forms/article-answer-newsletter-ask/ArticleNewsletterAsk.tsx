import { Show } from "solid-js";
import { AsideView, DEFAULT_DESCRIPTION, DEFAULT_TITLE, InlineView, listOf, shown, type EmailList } from "../newsletter";

/** The article's ask (QUIET-3): inline in the text, or as an aside beside it. */
export default function ArticleNewsletterAsk(props: { emailList?: EmailList; variant?: string; title?: string; description?: string; id?: string; class?: string }) {
  const title = () => shown(listOf(props.emailList)?.title, "title", props.title, DEFAULT_TITLE);
  const description = () => shown(listOf(props.emailList)?.description, "description", props.description, DEFAULT_DESCRIPTION);
  return (
    <Show when={props.variant === "Aside"} fallback={<InlineView id={props.id} class={props.class} title={title()} description={description()} />}>
      <AsideView id={props.id} class={props.class} title={title()} description={description()} />
    </Show>
  );
}
