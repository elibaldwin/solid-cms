import { randomUUID } from "node:crypto";

// Signs draft-preview links and sessions. Without CMS_PREVIEW_SECRET, both stop working when the server restarts.
// Held on globalThis so every copy of this module in a dev server signs with the same secret.
const holder = globalThis as { __cmsPreviewSecret?: string };
export const previewSecret: string = (holder.__cmsPreviewSecret ??= process.env.CMS_PREVIEW_SECRET ?? randomUUID());
