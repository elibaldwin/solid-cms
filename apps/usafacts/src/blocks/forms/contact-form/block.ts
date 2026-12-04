import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const contactForm = component(islands.ContactForm, {
  name: "ContactForm",
  label: "Contact Form",
  mode: "interactive",
  group: "Content",
  props: {
    headline: f.text({ required: true, default: "Contact us" }),
    description: f.multiline({ help: "Optional text shown under the headline" }),
    destinationEmail: f.text({
      label: "Destination email",
      help: "Inbox that receives submissions from this form. Must be a @usafacts.org address. Defaults to info@usafacts.org if not specified or invalid.",
      default: "info@usafacts.org",
    }),
    background: f.select(["white", "grey", "magenta"], { default: "white" }),
    nameFieldLabel: f.text({ label: "Name field label", required: true, default: "Name" }),
    emailFieldLabel: f.text({ label: "Email field label", required: true, default: "Email" }),
    messageFieldLabel: f.text({ label: "Message field label", required: true, default: "Message" }),
    additionalFields: f.array(
      f.object({
        displayName: f.text({ default: "More" }),
        longText: f.boolean({ help: "Render as a taller multi-line text box", default: false }),
      }),
      { help: "Optional extra fields included in the email (up to 20). Display name is required for each." },
    ),
    buttonText: f.text({ default: "Send" }),
    confirmationMessage: f.multiline({
      help: "Shown in place of the form after a successful submission",
      default: "Thanks! Your message has been sent.",
    }),
    formName: f.text({
      help: "Identifies this form in the notification email and analytics (e.g. \"Press inquiries\")",
    }),
  },
});
