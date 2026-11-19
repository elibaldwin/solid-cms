/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import { adminEntries } from "@cms/editor/server";
import { hasInteractiveBlocks, withoutUnusedPreloads } from "@cms/solid";
import { pageCss } from "@cms/core";
import type { StartServerRenderContext } from "@solidjs/vite-plugin";
import { renderToStream } from "@solidjs/web";
import { NoHydration, createMemo } from "solid-js";
import manifest from "virtual:solid-manifest";
import config from "../cms.config";
import App from "./App";
import Document from "./Document";
import { getPage } from "./server/pages";

function Page(props: { path: string; preview: string | null; clientEntry: string }) {
  const result = createMemo(() => getPage(props.path, props.preview));
  const interactive = () => hasInteractiveBlocks(config, result().page?.blocks ?? []);
  const title = () => (result().page?.fields.title as string | undefined) ?? "Not found";
  return (
    <Document title={title()} css={pageCss(config, result().page?.blocks ?? [])} clientEntry={interactive() ? props.clientEntry : undefined}>
      <App result={result()} />
    </Document>
  );
}

// The editor and its preview are a separate bundle. In development Vite serves their sources directly.
const admin = () => (import.meta.env.DEV ? { editor: "/src/admin/editor.tsx", preview: "/src/admin/preview.tsx" } : adminEntries());

/** The editor and its preview are client-rendered: the server sends only a shell for their script to fill. */
function Shell(props: { preview: boolean }) {
  return (
    <Document title="Editor" clientEntry={props.preview ? admin().preview : admin().editor}>
      {props.preview ? <main id="cms-root" /> : <div id="cms-root" />}
    </Document>
  );
}

export async function render(request: Request, context: StartServerRenderContext) {
  const url = new URL(request.url);
  const path = url.pathname;
  const isAdmin = path === "/admin" || path.startsWith("/admin/");
  // Everything, the page read included, runs under NoHydration: no hydration keys and no serialized state.
  const html = await renderToStream(
    () => (
      <NoHydration>
        {isAdmin ? (
          <Shell preview={path === "/admin/preview"} />
        ) : (
          <Page path={path} preview={url.searchParams.get("preview")} clientEntry={context.clientEntry} />
        )}
      </NoHydration>
    ),
    { manifest, nonce: context.nonce ?? undefined },
  );
  return isAdmin ? html : withoutUnusedPreloads(html);
}
