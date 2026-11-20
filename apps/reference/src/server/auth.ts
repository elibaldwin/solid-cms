import { createAuth } from "@cms/host/auth";
import { previewSecret } from "./preview";

// A deliberately simple local auth provider: a fixed user list (CMS_USERS replaces it) and a signed session cookie.
export const auth = createAuth({ secret: previewSecret });
export { currentUser } from "@cms/host/auth";
