import { createAuth } from "@cms/host/auth";
import { previewSecret } from "./preview";

// The demo sign-in: admin/admin and editor/editor, unless CMS_USERS lists others.
export const auth = createAuth({ secret: previewSecret });
export { currentUser } from "@cms/host/auth";
