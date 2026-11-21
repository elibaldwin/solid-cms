import { defineConfig, f, fragmentType, page, region, type Block, type ResolvedFragment } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { beforeEach, expect, test } from "vitest";
import { component } from "../component";
import { Page, Region } from "../layout";
import { mountPreview, type PreviewEvent } from "./mountPreview";

const Text = (props: { body: string; class?: string }) => <p class={props.class}>{props.body}</p>;
const config = defineConfig({
  types: [fragmentType()],
  pages: [
    page("landing", { route: "/*path", fields: {}, allow: ["Text"] }),
    page("bare", { route: "/bare/:slug", fields: {}, allow: ["Text"], regions: ["header"] }),
  ],
  components: [component(Text, { name: "Text", mode: "static", props: { body: f.text({ required: true }) } })],
  layout: { regions: { header: region({ label: "Site header" }), footer: region({ label: "Site footer" }) } },
});
const text = (id: string, body: string, styles?: Block["styles"]): Block => ({ id, type: "Text", props: { body }, ...(styles ? { styles } : {}) });
const fragment = (id: string, blocks: Block[]): ResolvedFragment => ({ id, name: id, stage: "published", blocks, params: [], resolved: {} });
const PageView = (props: { children: JSX.Element }) => <>{props.children}</>;
const Layout = () => (
  <>
    <header>
      <Region name="header" />
    </header>
    <main>
      <Page />
    </main>
    <footer>
      <Region name="footer" />
    </footer>
  </>
);

beforeEach(() => {
  document.head.replaceChildren();
  document.body.innerHTML = '<main id="cms-root"></main>';
});

async function mount(type: string) {
  const bridge = mountPreview({ config, root: document.getElementById("cms-root")!, PageView, Layout });
  const events: PreviewEvent[] = [];
  bridge.on((event) => void events.push(event));
  await bridge.load({ type, fields: {}, blocks: [text("p1", "Hello")] }, {}, { "region-header": fragment("region-header", [text("h1", "Masthead", { "": { color: { raw: "red" } } })]), "region-footer": fragment("region-footer", []) });
  flush();
  const at = (selector: string) => document.querySelector(selector)!;
  const fire = (selector: string, type: string) => at(selector).dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
  return { bridge, events, at, fire };
}

test("PREVIEW-1: the layout is drawn around the page, its regions' published blocks in it, their styles apart from the page's", async () => {
  const { at } = await mount("landing");
  // The layout draws its own <main>, so the root is no longer one.
  expect(at("#cms-root").localName).toBe("div");
  expect(at("#cms-root > header").innerHTML).toBe('<p class="c-region-header__h1">Masthead</p>');
  expect(at("#cms-root > main").textContent).toBe("Hello");
  // An empty region draws nothing, as on the published page.
  expect(at("#cms-root > footer").innerHTML).toBe("");
  expect(at("#cms-layout-styles").textContent).toContain(".c-region-header__h1{color:red}");
  expect(at("#cms-styles").textContent).not.toContain("region-header");
});

test("PREVIEW-1 and LAYOUT-4: a region the page's type leaves out is not drawn", async () => {
  const { at } = await mount("bare");
  expect(at("#cms-root > header").textContent).toBe("Masthead");
  expect(at("#cms-root > footer").childNodes.length).toBe(0);
});

test("PREVIEW-2: a click or hover in a region selects and hovers no page block; a double-click asks to edit it", async () => {
  const { events, fire } = await mount("landing");
  fire("header p", "pointermove");
  fire("header p", "click");
  fire("header p", "contextmenu");
  expect(events.filter((event) => event.type === "select" || event.type === "context" || (event.type === "hover" && event.block !== null))).toEqual([]);
  fire("header p", "dblclick");
  expect(events.at(-1)).toEqual({ type: "region", name: "header", action: "edit" });
  fire("main p", "click");
  expect(events.at(-1)).toEqual({ type: "select", block: "p1" });
});

test("PREVIEW-2: nothing dragged can be dropped inside a region", async () => {
  const { bridge, at } = await mount("landing");
  // jsdom lays nothing out: the point is wherever this says.
  let under = at("header p");
  document.elementFromPoint = () => under;
  expect(bridge.dropTargetAt(10, 10, { type: "Text" })).toBeNull();
  // Below everything, it would go at the end of the page.
  under = document.body;
  expect(bridge.dropTargetAt(10, 10, { type: "Text" })).toMatchObject({ parent: null, index: 1, ok: true });
});
