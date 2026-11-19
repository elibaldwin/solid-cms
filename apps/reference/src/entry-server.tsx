/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import { hasInteractiveBlocks, withoutUnusedPreloads } from "@cms/solid";
import type { StartServerRenderContext } from "@solidjs/vite-plugin";
import { renderToStream } from "@solidjs/web";
import { NoHydration, createMemo } from "solid-js";
import manifest from "virtual:solid-manifest";
import config from "../cms.config";
import App from "./App";
import Document from "./Document";
import { getPage } from "./server/pages";

function Page(props: { path: string; clientEntry: string }) {
  const page = createMemo(() => getPage(props.path));
  const interactive = () => hasInteractiveBlocks(config, page()?.blocks ?? []);
  return (
    <Document title={page()?.title ?? "Not found"} clientEntry={interactive() ? props.clientEntry : undefined}>
      <App page={page()} />
    </Document>
  );
}

export async function render(request: Request, context: StartServerRenderContext) {
  const path = new URL(request.url).pathname;
  // Everything, the page read included, runs under NoHydration: no hydration keys and no serialized state.
  const html = await renderToStream(
    () => (
      <NoHydration>
        <Page path={path} clientEntry={context.clientEntry} />
      </NoHydration>
    ),
    { manifest, nonce: context.nonce ?? undefined },
  );
  return withoutUnusedPreloads(html);
}
