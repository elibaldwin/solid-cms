import { createFormHandler } from "@cms/blocks/forms";

const holder = globalThis as { __fernForms?: Record<string, string>[] };
export const received: Record<string, string>[] = (holder.__fernForms ??= []);

export const handleForm = createFormHandler({
  newsletter(fields) {
    received.push({ form: "newsletter", ...fields });
    if (received.length > 50) received.shift();
  },
});
