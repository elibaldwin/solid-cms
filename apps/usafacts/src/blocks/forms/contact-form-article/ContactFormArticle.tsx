import { ContactView, type ContactProps } from "../contact";

/** An article's contact form: the same form, as wide as the article's text (QUIET-3). */
export default function ContactFormArticle(props: ContactProps) {
  return <ContactView {...props} layout="article" />;
}
