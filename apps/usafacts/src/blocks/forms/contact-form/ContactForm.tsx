import { ContactView, type ContactProps } from "../contact";

/** A basic page's contact form, on the site's grid (QUIET-3). */
export default function ContactForm(props: ContactProps) {
  return <ContactView {...props} layout="basic" />;
}
