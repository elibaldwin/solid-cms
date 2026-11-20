import { createFormHandler } from "@cms/blocks/forms";

/** What the paper's forms have been sent. A real paper would hand them to its mailing list; this one keeps the last few. */
const holder = globalThis as { __ledgerForms?: Record<string, string>[] };
export const received: Record<string, string>[] = (holder.__ledgerForms ??= []);

const keep = (form: string) => (fields: Record<string, string>) => {
  received.push({ form, ...fields });
  if (received.length > 50) received.shift();
};

export const handleForm = createFormHandler({ newsletter: keep("newsletter"), tips: keep("tips") });
