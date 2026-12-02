import { FRAGMENT_TYPE, defineConfig, f, fragmentType, page, region, type Block, type ResolvedFragment } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { For, flush } from "solid-js";
import { beforeEach, describe, expect, test } from "vitest";
import { component } from "../component";
import { editable } from "../edit";
import { Page, Region } from "../layout";
import { mountPreview, type PreviewEvent } from "./mountPreview";

const Text = (props: { body: string; class?: string }) => <p class={props.class}>{props.body}</p>;
const Bar = (props: { links: { label: string }[] }) => (
  <nav>
    <For each={props.links}>{(link, index) => <a data-cms-edit={editable(`links.${index()}.label`)}>{link.label}</a>}</For>
  </nav>
);
const config = defineConfig({
  types: [fragmentType()],
  pages: [
    page("landing", { route: "/*path", fields: { title: f.text(), note: f.multiline(), body: f.richText(), date: f.date() }, allow: ["Text", "Bar"] }),
    page("bare", { route: "/bare/:slug", fields: {}, allow: ["Text"], regions: ["header"] }),
  ],
  components: [
    component(Text, { name: "Text", mode: "static", props: { body: f.text({ required: true }) } }),
    component(Bar, { name: "Bar", mode: "static", props: { links: f.array(f.object({ label: f.text({ required: true }) }), { default: [] }) } }),
  ],
  layout: { regions: { header: region({ label: "Site header", blocks: {} }), footer: region({ label: "Site footer", blocks: {} }) } },
});
const text = (id: string, body: string, styles?: Block["styles"]): Block => ({ id, type: "Text", props: { body }, ...(styles ? { styles } : {}) });
const fragment = (id: string, blocks: Block[]): ResolvedFragment => ({ id, name: id, stage: "published", blocks, params: [], resolved: {} });
// A page's own fields, drawn when they have a value, marked to be edited in place (INLINE-1).
const PageView = (props: { fields: Record<string, unknown>; children: JSX.Element }) => (
  <>
    {props.fields.title !== undefined && <h1 data-cms-edit={editable("title")}>{String(props.fields.title)}</h1>}
    {props.fields.note !== undefined && <pre data-cms-edit={editable("note")}>{String(props.fields.note)}</pre>}
    {props.fields.date !== undefined && <time data-cms-edit={editable("date")}>{String(props.fields.date)}</time>}
    {props.fields.body !== undefined && <section data-cms-edit={editable("body")} />}
    {props.children}
  </>
);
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

test("REGION-3: a click in a region selects no page block and asks for the region; a hover outlines no page block", async () => {
  const { events, fire } = await mount("landing");
  fire("header p", "pointermove");
  fire("header p", "contextmenu");
  expect(events.filter((event) => event.type === "select" || event.type === "context" || (event.type === "hover" && event.block !== null))).toEqual([]);
  fire("header p", "click");
  expect(events.at(-1)).toEqual({ type: "region", name: "header", action: "edit" });
  fire("main p", "click");
  expect(events.at(-1)).toEqual({ type: "select", block: "p1" });
});

test("REGION-3: with a region in scope, its blocks are selected as its own, a click on the page goes back to the page, and another region can be clicked", async () => {
  const { bridge, events, fire, at } = await mount("landing");
  bridge.setScope({ instance: "region-header", fragment: "region-header" });
  await bridge.load({ type: "fragment", fields: { name: "Site header", params: [] }, blocks: [text("h1", "Masthead, edited")] }, {});
  flush();
  expect(at("header p").textContent).toBe("Masthead, edited");
  fire("header p", "click");
  expect(events.at(-1)).toEqual({ type: "select", block: "h1" });
  fire("main p", "click");
  expect(events.at(-1)).toEqual({ type: "page", block: "p1" });
  fire("main", "click");
  expect(events.at(-1)).toEqual({ type: "page", block: null });
  // What the page's next reading brings of the region is older than what its session has: the region keeps its own.
  bridge.setScope(null);
  bridge.setResolved({}, { "region-header": fragment("region-header", [text("h1", "Masthead")]), "region-footer": fragment("region-footer", [text("f1", "Footer")]) });
  flush();
  expect(at("header p").textContent).toBe("Masthead, edited");
  expect(at("footer p").textContent).toBe("Footer");
  bridge.setScope({ instance: "region-header", fragment: "region-header" });
  fire("footer p", "click");
  expect(events.at(-1)).toEqual({ type: "region", name: "footer", action: "edit" });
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

describe("INLINE-1, INLINE-2 and INLINE-4: text marked on the canvas", () => {
  const typeInto = (element: Element, text: string) => {
    element.textContent = text;
    element.dispatchEvent(new InputEvent("input", { bubbles: true }));
  };
  async function page(fields: Record<string, unknown>, blocks: Block[] = []) {
    const bridge = mountPreview({ config, root: document.getElementById("cms-root")!, PageView, Layout });
    const events: PreviewEvent[] = [];
    bridge.on((event) => void events.push(event));
    await bridge.load({ type: "landing", fields, blocks }, {}, { "region-header": fragment("region-header", []), "region-footer": fragment("region-footer", []) });
    flush();
    return { bridge, events, at: (selector: string) => document.querySelector(selector)! };
  }
  const click = (element: Element) => element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const key = (element: Element, keyName: string) => {
    const event = new KeyboardEvent("keydown", { key: keyName, bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    return event;
  };

  test("INLINE-1: marked outside any block, a page field is typed into, Enter ends a single-line one, and the page is drawn again from it", async () => {
    const { events, at } = await page({ title: "Home", note: "One" });
    click(at("main h1"));
    expect(at("main h1").getAttribute("contenteditable")).toBe("plaintext-only");
    typeInto(at("main h1"), "Home page");
    expect(events.at(-1)).toEqual({ type: "inline", block: null, path: ["title"], value: "Home page" });
    expect(key(at("main h1"), "Enter").defaultPrevented).toBe(true);
    at("main h1").dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    flush();
    expect(events.at(-1)).toEqual({ type: "inlineEnd" });
    expect(at("main h1").textContent).toBe("Home page");
    expect(at("main h1").hasAttribute("contenteditable")).toBe(false);
    // A multi-line field (OWN-2) takes the line break.
    click(at("main pre"));
    expect(key(at("main pre"), "Enter").defaultPrevented).toBe(false);
  });

  test("INLINE-2: a field inside a block's list is marked by its path", async () => {
    const { events, at } = await page({}, [{ id: "b", type: "Bar", props: { links: [{ label: "About" }, { label: "Contact" }] } }]);
    click(at("main nav a:nth-child(2)"));
    typeInto(at("main nav a:nth-child(2)"), "Write to us");
    expect(events.at(-1)).toEqual({ type: "inline", block: "b", path: ["links", 1, "label"], value: "Write to us" });
  });

  test("INLINE-1: a page's rich text field gets the in-place editor, as a block's does", async () => {
    const { bridge, events, at } = await page({ body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Words" }] }] } });
    click(at("main section"));
    await expect.poll(() => events.some((event) => event.type === "rich" && event.editor !== null)).toBe(true);
    expect(events.find((event) => event.type === "rich")).toMatchObject({ block: null, prop: "body" });
    bridge.endRich();
    expect(events.at(-1)).toMatchObject({ type: "rich", block: null, prop: "body", editor: null });
  });

  test("INLINE-4: a marked field that can't be typed into asks the editor to show it", async () => {
    const { events, at } = await page({ date: "2026-11-21" });
    click(at("main time"));
    expect(events.at(-1)).toEqual({ type: "field", block: null, path: ["date"] });
    expect(at("main time").hasAttribute("contenteditable")).toBe(false);
  });
});

test("BARE-1: a fragment is drawn as itself, with no page view, layout or region around it", async () => {
  const bridge = mountPreview({ config, root: document.getElementById("cms-root")!, PageView, Layout });
  await bridge.load({ type: FRAGMENT_TYPE, fields: { name: "Note", title: "Not a heading" }, blocks: [text("p1", "Hello")] }, {}, { "region-header": fragment("region-header", [text("h1", "Masthead")]), "region-footer": fragment("region-footer", []) });
  flush();
  const root = document.getElementById("cms-root")!;
  expect(root.textContent).toBe("Hello");
  expect(root.querySelector("h1, header, footer")).toBeNull();
  expect(root.querySelectorAll("p")).toHaveLength(1);
});
