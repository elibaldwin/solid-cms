import type { EditorApi } from "./api";

/** The calls the editor makes to its server, besides sending a file: what one route answers (ACCESS-2). */
export type EditorCall = Exclude<keyof EditorApi, "uploadAsset">;

/**
 * Every editor call, by name. The host's route answers only these, and the shared check calls each without a session.
 * A call added to `EditorApi` and not here doesn't typecheck.
 */
export const EDITOR_CALLS = {
  loadSession: true,
  savePreference: true,
  listPages: true,
  loadPage: true,
  entryStamp: true,
  listEntries: true,
  listView: true,
  chooseEntries: true,
  usageSummary: true,
  describeEntries: true,
  choicesFrom: true,
  deleteEntries: true,
  loadEntry: true,
  createEntry: true,
  createPage: true,
  duplicateEntry: true,
  saveDraft: true,
  publishEntry: true,
  unpublishEntry: true,
  publishEntries: true,
  unpublishEntries: true,
  deleteEntry: true,
  discardDraft: true,
  undoDiscard: true,
  loadVersion: true,
  entryChanges: true,
  restoreVersion: true,
  previewLink: true,
  scheduleChange: true,
  unscheduleChange: true,
  rescheduleChange: true,
  runScheduledNow: true,
  listScheduled: true,
  searchEntries: true,
  summarizeEntries: true,
  resolveContent: true,
  listFragments: true,
  fragmentPages: true,
  listAssets: true,
  assetFolders: true,
  assetFolderTree: true,
  makeAssetFolder: true,
  moveAssets: true,
  moveAssetFolder: true,
  removeAssetFolder: true,
  loadAsset: true,
  updateAsset: true,
  deleteAsset: true,
  deleteAssets: true,
  listRedirects: true,
  pageRedirects: true,
  addRedirect: true,
  editRedirect: true,
  removeRedirect: true,
} as const satisfies Record<EditorCall, true>;

export const isEditorCall = (name: string): name is EditorCall => Object.hasOwn(EDITOR_CALLS, name);

/** The header every call carries, which only the site's own pages can send: a cross-site form can't set it. */
export const EDITOR_HEADER = "x-cms-editor";

/** Where the calls go: `<basePath>/api/<call>`, posting `{ args }`, answered with `{ value }` or `{ error }`. */
export const editorCallPath = (basePath: string, call: string) => `${basePath}/api/${call}`;
export const uploadPath = (basePath: string) => `${basePath}/assets/upload`;

/** The editor's API over HTTP, as the host's editor routes serve it: each call a POST, and files to the upload route. */
export function httpEditorApi(basePath: string): EditorApi {
  const call = (name: EditorCall) => async (...args: unknown[]) => {
    const response = await fetch(editorCallPath(basePath, name), { method: "POST", headers: { "content-type": "application/json", [EDITOR_HEADER]: "1" }, body: JSON.stringify({ args }) });
    const body = (await response.json()) as { value?: unknown; error?: string };
    if (!response.ok || body.error !== undefined) throw new Error(body.error ?? `Something went wrong on the server (${response.status}).`);
    return body.value;
  };
  const uploadAsset: EditorApi["uploadAsset"] = async (file, options = {}) => {
    const body = new FormData();
    body.set("file", file);
    if (options.folder) body.set("folder", options.folder);
    try {
      const response = await fetch(uploadPath(basePath), { method: "POST", body, headers: { "x-cms-upload": "1" } });
      return (await response.json()) as Awaited<ReturnType<EditorApi["uploadAsset"]>>;
    } catch {
      return { ok: false, issues: [{ path: "", message: "The upload failed. Check your connection and try again." }] };
    }
  };
  return { ...(Object.fromEntries(Object.keys(EDITOR_CALLS).map((name) => [name, call(name as EditorCall)])) as Omit<EditorApi, "uploadAsset">), uploadAsset };
}
