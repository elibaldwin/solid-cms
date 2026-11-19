import type { CmsConfig } from "@cms/core";
import type { ThemePreference } from "@cms/ui";
import { createContext, useContext } from "solid-js";
import type { EditorApi, EditorSession } from "./api";
import type { Router } from "./router";

/** What every editor screen needs, provided once at the root. */
export interface EditorEnv {
  config: CmsConfig;
  api: EditorApi;
  router: Router;
  /** Where the editor is mounted in the host app, e.g. "/admin". */
  basePath: string;
  previewUrl: string;
  user: () => EditorSession["user"] | undefined;
  theme: () => ThemePreference;
  setTheme: (theme: ThemePreference) => void;
}

const EnvContext = createContext<EditorEnv>();
export const EnvProvider = EnvContext;
export const useEnv = () => useContext(EnvContext);
