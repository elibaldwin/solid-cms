import { defineConfig, f, type Block } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { renderToString } from "@solidjs/web";
import { expect, test, vi } from "vitest";
import { PublishedBlocks, hasInteractiveBlocks } from "./Blocks";
import { component } from "./component";

const Text = (props: { body: string; size: string; class?: string }) => (
  <p class={props.class} data-size={props.size}>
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
