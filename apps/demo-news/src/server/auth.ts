import { createAuth } from "@cms/host/auth";
import { previewSecret } from "./preview";

export const auth = createAuth({ secret: previewSecret });
export { currentUser } from "@cms/host/auth";
