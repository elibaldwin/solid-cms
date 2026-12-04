import { defineConfig, expandFragments, f, fragmentType, type Block } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { renderToString } from "@solidjs/web";
import { For, createContext, useContext } from "solid-js";
import { expect, test, vi } from "vitest";
import { PublishedBlocks, hasInteractiveBlocks } from "./Blocks";
import { WrittenValues, finishIslands } from "./islands";
import { component } from "./component";
import { setBlockMarks } from "./marks";

const Text = (props: { body: string; size: string; class?: string; id?: string }) => (
  <p id={props.id} class={props.class} data-size={props.size}>
    {props.body}
  </p>
);
const Box = (props: { children: JSX.Element; class?: string }) => <section class={props.class}>{props.children}</section>;
const Pair = (props: { left: string; right: string }) => (
  <>
    <dt>{props.left}</dt>
    <dd>{props.right}</dd>
  </>
);

const config = defineConfig({
  components: [
    component(Text, { name: "Text", mode: "static", props: { body: f.text({ required: true }), size: f.select(["s", "m"], { default: "m" }) } }),
    component(Text, {
      name: "Note",
      mode: "static",
      props: { body: f.text({ required: true }), size: f.select(["s", "m"], { default: "m" }) },
      variants: { plain: { styles: {} }, lead: { styles: { "": { "font-size": { raw: "1.25rem" } } } } },
    }),
    component(Box, { name: "Box", mode: "static", props: {}, slots: { children: {} } }),
    component(Pair, { name: "Pair", mode: "static", wrapper: true, props: { left: f.text({ required: true }), right: f.text({ required: true }) } }),
  ],
});

const strip = (html: string) => html.replace(/<!--.*?-->/g, "");
const render = (blocks: Block[]) => strip(renderToString(() => <PublishedBlocks config={config} blocks={blocks} />));

test("static blocks render as plain HTML: defaults applied, no hydration keys, no wrappers, no scripts", () => {
  const html = render([
    { id: "a", type: "Text", props: { body: "one" } },
    { id: "b", type: "Box", props: {}, slots: { children: [{ id: "c", type: "Text", props: { body: "two", size: "s" } }] } },
  ]);
  expect(html).toBe('<p data-size="m">one</p><section><p data-size="s">two</p></section>');
  expect(hasInteractiveBlocks(config, [{ id: "a", type: "Text", props: {} }])).toBe(false);
});

test("STYLE-4: a styled block carries its class on its own root; a wrapper appears only for a component that asks for one", () => {
  const styles = { "": { color: { raw: "red" } } };
  const html = render([
    { id: "a", type: "Text", props: { body: "one" }, styles },
    { id: "p", type: "Pair", props: { left: "L", right: "R" }, styles },
    { id: "q", type: "Pair", props: { left: "L", right: "R" } },
  ]);
  expect(html).toBe('<p class="c-a" data-size="m">one</p><div class="c-p"><dt>L</dt><dd>R</dd></div><div><dt>L</dt><dd>R</dd></div>');
});

test("RENDER-9: an unknown component renders nothing in production", () => {
  expect(render([{ id: "x", type: "Removed", props: {} }, { id: "a", type: "Text", props: { body: "kept" } }])).toBe('<p data-size="m">kept</p>');
});

test("PLAT-9: a block whose component is gone is left out, the rest renders, and it is logged once per render", () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const html = render([
    { id: "a", type: "Text", props: { body: "kept" } },
    { id: "b", type: "Gone", props: {} },
    { id: "c", type: "Box", props: {}, slots: { children: [{ id: "d", type: "Gone", props: {} }, { id: "e", type: "AlsoGone", props: {} }, { id: "f", type: "Text", props: { body: "inside" } }] } },
  ]);
  expect(html).toBe('<p data-size="m">kept</p><section><p data-size="m">inside</p></section>');
  expect(logged).toHaveBeenCalledTimes(1);
  expect(logged.mock.calls[0]![0]).toContain('unknown components "AlsoGone", "Gone"');
  logged.mockClear();
  render([{ id: "a", type: "Text", props: { body: "fine" } }]);
  expect(logged).not.toHaveBeenCalled();
  logged.mockRestore();
});

test("FRAG-6: a fragment renders as its blocks, with nothing around them, and an island in a fragment placed twice is two islands", () => {
  const Counter = (props: { label: string }) => <button type="button">{props.label}</button>;
  const withFragments = defineConfig({
    types: [fragmentType()],
    components: [...config.components.values(), component(Counter, { name: "Counter", mode: "interactive", props: { label: f.text({ required: true }) } })],
  });
  const fragments = {
    f1: {
      id: "f1",
      name: "Shared",
      blocks: [{ id: "b", type: "Box", props: {}, slots: { children: [{ id: "t", type: "Text", props: { body: "theirs" } }, { id: "k", type: "Counter", props: { label: "Count" } }] } }],
      params: [{ block: "t", prop: "body" }],
    },
  };
  // What the fetcher hands the renderer: each instance filled in.
  const blocks = expandFragments(
    [
      { id: "i1", type: "Fragment", props: { fragment: "f1", overrides: { t: { type: "Text", props: { body: "mine" } } } } },
      { id: "i2", type: "Fragment", props: { fragment: "f1" } },
    ],
    fragments,
  );
  const html = renderToString(() => <PublishedBlocks config={withFragments} blocks={blocks} />);
  const [markup, data] = strip(html).replace(/ _hk="[^"]*"/g, "").split('<script type="application/json" id="cms-islands">');
  const island = '<button type="button">Count</button>';
  expect(markup).toBe(`<section><p data-size="m">mine</p>${island}</section><section><p data-size="m">theirs</p>${island}</section>`);
  // Each has an id of its own to hydrate under: the instance's, then the block's.
  expect((JSON.parse(data!.replace("</script>", "")) as { id: string }[]).map((entry) => entry.id)).toEqual(["i1__k", "i2__k"]);
  expect(hasInteractiveBlocks(withFragments, blocks)).toBe(true);
});

test("STYLEUI-8 and STYLEUI-9: a block's variant class and anchor are on its own root, or on the wrapper of a component that asks for one", () => {
  const html = render([
    { id: "a", type: "Note", props: { body: "one" }, variant: "lead", anchor: "intro", styles: { "": { color: { raw: "red" } } } },
    { id: "b", type: "Note", props: { body: "two" } },
    { id: "p", type: "Pair", props: { left: "L", right: "R" }, anchor: "terms" },
  ]);
  expect(html).toBe('<p id="intro" class="v-Note-lead c-a" data-size="m">one</p><p class="v-Note-plain" data-size="m">two</p><div id="terms"><dt>L</dt><dd>R</dd></div>');
});

test("CHART-3: a context a static block provides reaches the blocks in its slots, on the published page as in the preview", () => {
  const Caption = createContext<{ caption?: string }>({});
  const Frame = (props: { caption?: string; children: JSX.Element }) => (
    <Caption
      value={{
        get caption() {
          return props.caption;
        },
      }}
    >
      {props.children}
    </Caption>
  );
  const Said = () => <span>{useContext(Caption).caption ?? "none"}</span>;
  const framed = defineConfig({
    components: [component(Frame, { name: "Frame", mode: "static", props: { caption: f.text() }, slots: { children: {} } }), component(Said, { name: "Said", mode: "static", props: {} })],
  });
  const html = strip(renderToString(() => <PublishedBlocks config={framed} blocks={[{ id: "f", type: "Frame", props: { caption: "Tides" }, slots: { children: [{ id: "s", type: "Said", props: {} }] } }]} />));
  expect(html).toBe("<span>Tides</span>");
});

test("ONE-6: a block that lacks a required value is left out of the published page, as the preview guards it, and the rest renders", () => {
  // A reference to an entry that isn't published reads as null, as an unset value does.
  const html = render([
    { id: "a", type: "Text", props: { body: null } },
    { id: "b", type: "Text", props: { body: "kept" } },
  ]);
  expect(html).toBe('<p data-size="m">kept</p>');
});

test("FID-1: in the measurement mode each block's root carries its stored id and its component's name; readers get neither", () => {
  const blocks: Block[] = [
    { id: "a", type: "Text", props: { body: "one" } },
    { id: "b", type: "Box", props: {}, slots: { children: [{ id: "c", type: "Pair", props: { left: "L", right: "R" } }] } },
  ];
  expect(render(blocks)).not.toContain("data-fid");
  setBlockMarks(true);
  try {
    expect(render(blocks)).toBe('<p data-fid-id="a" data-fid-c="Text" data-size="m">one</p><section data-fid-id="b" data-fid-c="Box"><div data-fid-id="c" data-fid-c="Pair"><dt>L</dt><dd>R</dd></div></section>');
  } finally {
    setBlockMarks(false);
  }
});

test("ISLAND-2: an interactive block's page query is written into the page once, however many islands are given it, in however many trees, and each island's data points at it", () => {
  const Places = (props: { places: { items: unknown[] } }) => <p>{props.places.items.length}</p>;
  const withQuery = defineConfig({ components: [component(Places, { name: "Places", mode: "interactive", props: { places: f.pageQuery("siblings") } })] });
  const places = { items: [{ name: "Rhode Island" }, { name: "Ohio" }] };
  const block = (id: string): Block => ({ id, type: "Places", props: { places } });
  const html = renderToString(() => (
    <WrittenValues value={new Set()}>
      <PublishedBlocks config={withQuery} blocks={[block("a"), block("b")]} />
      <PublishedBlocks config={withQuery} blocks={[block("c")]} name="footer" />
    </WrittenValues>
  ));
  const held = [...html.matchAll(/<script type="application\/json" id="cms-shared-([^"]+)">([^<]*)<\/script>/g)];
  expect(held).toHaveLength(1);
  expect(JSON.parse(held[0]![2]!)).toEqual(places);
  const data = [...html.matchAll(/<script type="application\/json" id="cms-islands[^"]*"[^>]*>([^<]*)<\/script>/g)].flatMap((match) => JSON.parse(match[1]!) as { props: Record<string, unknown> }[]);
  expect(data.map((island) => island.props.places)).toEqual([0, 1, 2].map(() => ({ "$cms-shared": held[0]![1] })));
  expect(html).not.toMatch(/Ohio[^]*Ohio/);
  // Each island is still drawn from the value on the server.
  expect(strip(html)).toContain("<p");
});

test("ISLAND-5: an interactive component's static part is drawn as its children, and the props only it reads are left out of its data", () => {
  const Row = (props: { names?: string[]; children?: JSX.Element }) => <section><button type="button">Next</button>{props.children}</section>;
  const Names = (props: { names?: string[] }) => (
    <ul>
      <For each={props.names ?? []}>{(name) => <li>{name}</li>}</For>
    </ul>
  );
  const withStatics = defineConfig({ components: [component(Row, { name: "Row", mode: "interactive", props: { names: f.array(f.text()) }, statics: { draw: Names, props: ["names"] } })] });
  const html = renderToString(() => <PublishedBlocks config={withStatics} blocks={[{ id: "row", type: "Row", props: { names: ["Ada", "Grace"] } }]} />);
  const [island] = JSON.parse(/<script type="application\/json" id="cms-islands"[^>]*>([^<]*)<\/script>/.exec(html)![1]!) as { props: Record<string, unknown>; slots: Record<string, number> }[];
  expect(island!.props).not.toHaveProperty("names");
  expect(island!.slots).toEqual({ children: 1 });
  expect(html).toMatch(/<ul><li>Ada<\/li><li>Grace<\/li><\/ul>/);
});

test("ISLAND-3: a page's client script is settled from the islands it drew, the route's own included: none without one, the entry with one", () => {
  const head = '<link rel="modulepreload" href="/c.js"><script>(self._$HY||(_$HY={}))</script><script type="module" async src="/entry.js" id="cms-entry"></script>';
  const page = (body: string) => `<html><head>${head}</head><body>${body}<script>_$HY.s[""]=1</script></body></html>`;
  expect(finishIslands(page("<p>text</p>"))).not.toMatch(/<script|modulepreload/);
  const island = page('<script type="application/json" id="cms-islands-picker">[]</script>');
  expect(finishIslands(island)).toBe(island);
});
