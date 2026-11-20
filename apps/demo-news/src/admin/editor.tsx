import { mountEditor, type EditorApi } from "@cms/editor";
import config from "../../cms.config";
import * as server from "../server/editor";

/**
 * Everything the editor asks of the server is a server function, except sending a file, which is a request to a
 * route (see middleware.ts). The header marks it as coming from this site's own pages.
 */
const uploadAsset: EditorApi["uploadAsset"] = async (file, options = {}) => {
  const body = new FormData();
  body.set("file", file);
  if (options.folder) body.set("folder", options.folder);
  try {
    const response = await fetch("/admin/assets/upload", { method: "POST", body, headers: { "x-cms-upload": "1" } });
    return (await response.json()) as Awaited<ReturnType<EditorApi["uploadAsset"]>>;
  } catch {
    return { ok: false, issues: [{ path: "", message: "The upload didn't reach the server." }] };
  }
};

mountEditor(document.getElementById("cms-root")!, { config, api: { ...server, uploadAsset }, basePath: "/admin", previewUrl: "/admin/preview" });
