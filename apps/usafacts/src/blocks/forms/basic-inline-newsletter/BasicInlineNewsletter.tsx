import { BasicView, listOf, shown, type EmailList } from "../newsletter";

/** The basic ask (QUIET-3): the letter, the title and its line, and the form, between optional hairlines. */
export default function BasicInlineNewsletter(props: {
  emailList?: EmailList;
  title?: string;
  description?: string;
  topHairline?: boolean;
  bottomHairline?: boolean;
  bottomPadding?: boolean;
  id?: string;
  class?: string;
}) {
  return (
    <BasicView
      id={props.id}
      class={props.class}
      title={shown(listOf(props.emailList)?.title, "title", props.title, "Sign up for our public policy newsletter")}
      description={shown(listOf(props.emailList)?.description, "description", props.description)}
      topHairline={props.topHairline}
      bottomHairline={props.bottomHairline}
      bottomPadding={props.bottomPadding}
    />
  );
}
