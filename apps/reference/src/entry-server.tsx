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
  const result = createMemo(() => getPage(props.path));
  const interactive = () => hasInteractiveBlocks(config, result().page?.blocks ?? []);
  const title = () => (result().page?.fields.title as string | undefined) ?? "Not found";
  return (
    <Document title={title()} clientEntry={interactive() ? props.clientEntry : undefined}>
      <App result={result()} />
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
