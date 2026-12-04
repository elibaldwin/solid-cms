import { HIGHLIGHT_DESCRIPTION, HIGHLIGHT_TITLE, HighlightView, listOf, shown, type EmailList } from "../newsletter";

/** The highlighted ask (QUIET-3): the large letter and title, with the form beside them from lg up. */
export default function InlineNewsletterHighlight(props: { emailList?: EmailList; title?: string; subscribeText?: string; topSpacing?: boolean; bottomSpacing?: boolean; hideGraphShape?: boolean; id?: string; class?: string }) {
  return (
    <HighlightView
      id={props.id}
      class={props.class}
      title={shown(listOf(props.emailList)?.title, "title", props.title, HIGHLIGHT_TITLE)}
      description={shown(listOf(props.emailList)?.description, "subscribeText", props.subscribeText, HIGHLIGHT_DESCRIPTION)}
      topSpacing={props.topSpacing}
      bottomSpacing={props.bottomSpacing}
      hideGraphShape={props.hideGraphShape}
    />
  );
}
