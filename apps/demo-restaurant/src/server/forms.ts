import { createFormHandler } from "@cms/blocks/forms";
import { site } from "./cms";

/** A form's post, kept as a submission entry: the editor lists them under "Form submission". */
const keep = (form: "contact" | "private-dining") => async (fields: Record<string, string>) => {
  const cms = await site.cms;
  const name = fields.name?.trim() || "Someone";
  await cms.create("submission", {
    title: `${form === "contact" ? "Message" : "Private dining inquiry"} from ${name}`,
    form,
    name,
    email: fields.email ?? "",
    received: new Date().toISOString(),
    fields,
  });
};

export const handleForm = createFormHandler({ contact: keep("contact"), "private-dining": keep("private-dining") });
