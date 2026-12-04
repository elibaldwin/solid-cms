import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, InlineView, listOf, shown, type EmailList } from "../newsletter";

/** The inline ask (QUIET-3), in its newsletter's words when it names one. */
export default function InlineNewsletter(props: { emailList?: EmailList; title?: string; description?: string; id?: string; class?: string }) {
  return (
    <InlineView
      id={props.id}
      class={props.class}
      title={shown(listOf(props.emailList)?.title, "title", props.title, DEFAULT_TITLE)}
      description={shown(listOf(props.emailList)?.description, "description", props.description, DEFAULT_DESCRIPTION)}
    />
  );
}
