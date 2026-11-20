import { mountEditor, type EditorApi } from "@cms/editor";
import config from "../../cms.config";
import * as server from "../server/editor";

/** Files are sent to a route rather than a server function. The header marks the request as this site's own. */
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
