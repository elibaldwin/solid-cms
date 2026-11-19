import { createFormHandler } from "@cms/blocks/forms";

/** What the demo's contact form has been sent. A real site would mail it or store it; this one keeps the last few in memory. */
const holder = globalThis as { __formMessages?: Record<string, string>[] };
export const messages: Record<string, string>[] = (holder.__formMessages ??= []);

/** The site's form handlers, by the name a Form block is given. */
export const handleForm = createFormHandler({
  contact(fields) {
    messages.push(fields);
    if (messages.length > 20) messages.shift();
  },
});
