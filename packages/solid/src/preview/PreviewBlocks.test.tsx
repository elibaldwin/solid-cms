import { applyOp, createBlock, defineConfig, f, fragmentType, type, type Block, type EditableDoc, type ResolvedRefs } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { render } from "@solidjs/web";
import { For, Show, createContext, createStore, flush, useContext } from "solid-js";
import { expect, test } from "vitest";
import { component } from "../component";
import { PreviewBlocks, type PreviewFragment } from "./PreviewBlocks";
import { createBlockRegistry } from "./registry";

const product = type("product", { name: f.text({ required: true }) });

const Text = (props: { body: string; size: string }) => <p data-size={props.size}>{props.body}</p>;
const Box = (props: { heading?: string; children: JSX.Element }) => (
  <section>
    <h2>{props.heading}</h2>
    {props.children}
  </section>
);
const Pair = (props: { left: string; right: string }) => (
  <>
    <dt>{props.left}</dt>
    <dd>{props.right}</dd>
  </>
);
const List = (props: { items: { label: string }[] }) => (
  <ul>
    <For each={props.items}>{(item) => <li>{item.label}</li>}</For>
  </ul>
);
const Card = (props: { product?: { name: string } | null }) => <article>{props.product?.name ?? "…"}</article>;
const Styled = (props: { label: string; class?: string }) => <p class={props.class}>{props.label}</p>;

const config = defineConfig({
  types: [product],
  components: [
    component(Text, { name: "Text", mode: "static", props: { body: f.text({ required: true }), size: f.select(["s", "m"], { default: "m" }) } }),
    component(Box, { name: "Box", mode: "static", props: { heading: f.text() }, slots: { children: {} } }),
    component(Pair, { name: "Pair", mode: "static", props: { left: f.text({ required: true }), right: f.text({ required: true }) } }),
    component(List, { name: "List", mode: "static", props: { items: f.array(f.object({ label: f.text({ required: true }) }), { default: [] }) } }),
    component(Card, { name: "Card", mode: "static", props: { product: f.ref(product, { select: { name: true } }) } }),
    component(Styled, { name: "Styled", mode: "static", props: { label: f.text({ required: true }) } }),
    component((props: { product: { name: string } }) => <article>{props.product.name}</article>, {
      name: "Needy",
      mode: "static",
      props: { product: f.ref(product, { required: true, select: { name: true } }) },
    }),
    component(Pair, { name: "WrappedPair", mode: "static", wrapper: true, props: { left: f.text({ required: true }), right: f.text({ required: true }) } }),
  ],
});

const blocks = (): Block[] => [
  { id: "a", type: "Text", props: { body: "first" } },
  { id: "box", type: "Box", props: { heading: "Box" }, slots: { children: [{ id: "b", type: "Text", props: { body: "inner", size: "s" } }] } },
  { id: "pair", type: "Pair", props: { left: "L", right: "R" } },
  { id: "list", type: "List", props: { items: [{ label: "one" }, { label: "two" }] } },
  { id: "card", type: "Card", props: { product: "p1" } },
];

function mount() {
  const root = document.createElement("div");
  const [doc, setDoc] = createStore<EditableDoc>({ fields: {}, blocks: blocks() });
  const [resolved, setResolved] = createStore<ResolvedRefs>({});
  const registry = createBlockRegistry();
  const dispose = render(() => <PreviewBlocks config={config} blocks={doc.blocks} resolved={resolved} registry={registry} />, root);
  const edit = (op: Parameters<typeof applyOp>[1]) => {
    setDoc((draft) => {
      applyOp(draft, op);
    });
    flush();
  };
  return { root, registry, edit, setResolved, dispose };
}

test("the preview renders the same markup the components produce, with nothing added", () => {
  const { root, dispose } = mount();
  expect(root.innerHTML).toBe(
    '<p data-size="m">first</p><section><h2>Box</h2><p data-size="s">inner</p></section><dt>L</dt><dd>R</dd><ul><li>one</li><li>two</li></ul><article>…</article>',
  );
  dispose();
});

test("EDIT-4: editing one block's prop keeps every other block's DOM nodes, and its own root node", () => {
  const { root, edit, dispose } = mount();
  const before = [...root.querySelectorAll("*")];
  const inner = root.querySelector("section p")!;

  edit({ type: "setProp", block: "b", path: ["body"], value: "changed" });

  const after = [...root.querySelectorAll("*")];
  expect(after).toHaveLength(before.length);
  after.forEach((node, index) => expect(node).toBe(before[index]));
  expect(inner.textContent).toBe("changed");

  edit({ type: "setProp", block: "list", path: ["items", 1, "label"], value: "deux" });
  expect([...root.querySelectorAll("li")]).toEqual(before.filter((node) => node.tagName === "LI"));
  expect(root.querySelector("li:last-child")?.textContent).toBe("deux");
  dispose();
});

test("blocks map to their nodes without wrappers, including multi-root and nested blocks", () => {
  const { root, registry, dispose } = mount();
  flush();
  expect(registry.nodesOf("pair").map((node) => (node as Element).tagName)).toEqual(["DT", "DD"]);
  expect(registry.blockAt(root.querySelector("dd"))).toBe("pair");
  expect(registry.blockAt(root.querySelector("section p"))).toBe("b");
  expect(registry.blockAt(root.querySelector("h2"))).toBe("box");
  expect(registry.blockAt(root.querySelector("li"))).toBe("list");
  expect(registry.blockAt(root)).toBeUndefined();
  dispose();
});

test("STYLE-4: a styled block gets its generated class, in place, and only an opted-in component gets a wrapper", () => {
  const root = document.createElement("div");
  const [doc, setDoc] = createStore<EditableDoc>({
    fields: {},
    blocks: [
      { id: "s1", type: "Styled", props: { label: "one" }, styles: { "": { color: { raw: "red" } } } },
      { id: "s2", type: "Styled", props: { label: "two" } },
      { id: "w1", type: "WrappedPair", props: { left: "L", right: "R" }, styles: { "": { color: { raw: "red" } } } },
    ],
  });
  const dispose = render(() => <PreviewBlocks config={config} blocks={doc.blocks} resolved={{}} registry={createBlockRegistry()} />, root);
  expect(root.innerHTML).toBe('<p class="c-s1">one</p><p>two</p><div class="c-w1"><dt>L</dt><dd>R</dd></div>');

  const second = root.querySelectorAll("p")[1]!;
  setDoc((draft) => {
    applyOp(draft, { type: "setStyle", block: "s2", condition: "md", property: "padding", value: { token: "spacing.4" } });
  });
  flush();
  expect(root.querySelectorAll("p")[1]).toBe(second);
  expect(second.className).toBe("c-s2");
  dispose();
});

test("a new block renders at once, and one that still needs a reference shows a placeholder instead of its component", () => {
  const { root, edit, setResolved, dispose } = mount();
  const first = root.querySelector("p")!;
  edit({ type: "insert", parent: null, slot: "", index: 1, block: createBlock(config, "Text", "new") });
  expect(root.querySelector("p")).toBe(first);
  expect(root.children[1]?.outerHTML).toBe('<p data-size="m"></p>');

  edit({ type: "insert", parent: "box", slot: "children", index: 0, block: { id: "need", type: "Needy", props: {} } });
  expect(root.querySelector("section [data-cms-placeholder]")?.textContent).toBe("Needy: choose product");
  edit({ type: "setProp", block: "need", path: ["product"], value: "p9" });
  setResolved((draft) => {
    draft["blocks/need/product"] = [{ id: "p9", type: "product", name: "Lamp" }];
  });
  flush();
  expect(root.querySelector("section article")?.textContent).toBe("Lamp");
  expect(root.querySelector("[data-cms-placeholder]")).toBeNull();

  edit({ type: "move", block: "a", parent: "box", slot: "children", index: 2 });
  edit({ type: "remove", block: "new" });
  expect([...root.children].map((node) => node.tagName)).toEqual(["SECTION", "DT", "DD", "UL", "ARTICLE"]);
  expect(root.querySelector("section")?.lastElementChild?.textContent).toBe("first");
  dispose();
});

test("a reference prop shows its resolved data, and updates in place when the data arrives", () => {
  const { root, setResolved, dispose } = mount();
  const card = root.querySelector("article")!;
  setResolved((draft) => {
    draft["blocks/card/product"] = [{ id: "p1", type: "product", name: "Mug" }];
  });
  flush();
  expect(root.querySelector("article")).toBe(card);
  expect(card.textContent).toBe("Mug");
  dispose();
});

test("PLAT-9: a block whose component is gone is a placeholder in the preview that can be found and removed", () => {
  const { root, registry, edit, dispose } = mount();
  edit({ type: "insert", block: { id: "gone", type: "Carousel3000", props: { speed: 9 } }, parent: null, slot: "", index: 1 });
  const placeholder = root.querySelector("[data-cms-unknown]")!;
  expect(placeholder.textContent).toBe(`Unknown component "Carousel3000". It won't appear on the published page.`);
  // It sits where the block is, between its neighbors, and the editor can select it like any block.
  expect(placeholder.previousElementSibling?.textContent).toBe("first");
  expect(placeholder.nextElementSibling?.localName).toBe("section");
  expect(registry.blockAt(placeholder)).toBe("gone");
  expect(registry.nodesOf("gone")).toEqual([placeholder]);

  edit({ type: "remove", block: "gone" });
  expect(root.querySelector("[data-cms-unknown]")).toBeNull();
  expect(registry.nodesOf("gone")).toEqual([]);
  dispose();
});

test("FRAG-3 and FRAG-4: a fragment instance draws the fragment's blocks in its place, with its own parameter values, and follows the fragment", () => {
  const withFragments = defineConfig({ types: [product, fragmentType()], components: [...config.components.values()].filter((def) => def.name !== "Fragment") });
  const root = document.createElement("div");
  const [doc, setDoc] = createStore<EditableDoc>({
    fields: {},
    blocks: [
      { id: "i1", type: "Fragment", props: { fragment: "f1", overrides: { t: { type: "Text", props: { body: "mine" } }, c: { type: "Card", props: { product: "p2" } }, b: { type: "Box", props: { heading: "not offered" } } } } },
      { id: "i2", type: "Fragment", props: { fragment: "f1" } },
      { id: "gone", type: "Fragment", props: { fragment: "nope" } },
    ],
  });
  const resolved: ResolvedRefs = { "blocks/i1/overrides/c/product": [{ name: "Saw" }] };
  const [fragments, setFragments] = createStore<Record<string, PreviewFragment>>({
    f1: {
      blocks: [{ id: "b", type: "Box", props: { heading: "Shared" }, slots: { children: [{ id: "t", type: "Text", props: { body: "theirs" } }, { id: "c", type: "Card", props: { product: "p1" } }] } }],
      params: [{ block: "t", prop: "body" }, { block: "c", prop: "product" }],
      resolved: { "blocks/c/product": [{ name: "Hammer" }] },
    },
  });
  const registry = createBlockRegistry();
  const dispose = render(() => <PreviewBlocks config={withFragments} blocks={doc.blocks} resolved={resolved} registry={registry} fragments={fragments} />, root);
  const section = (heading: string, body: string, card: string) => `<section><h2>${heading}</h2><p data-size="m">${body}</p><article>${card}</article></section>`;
  const missing = '<div data-cms-placeholder="">This fragment can\'t be shown.</div>';
  // Nothing is added around an instance. The first sets two parameters; a value for a prop that is no parameter is ignored.
  expect(root.innerHTML).toBe(section("Shared", "mine", "Saw") + section("Shared", "theirs", "Hammer") + missing);

  // Each block inside is known by the instance's id and its own, and the instance by everything it drew.
  const [first, second] = root.querySelectorAll("section");
  expect(registry.blockAt(first!.querySelector("p"))).toBe("i1__t");
  expect(registry.blockAt(second!.querySelector("p"))).toBe("i2__t");
  expect(registry.nodesOf("i1")).toEqual([first]);

  // An edit to the fragment reaches every instance that doesn't set that value itself; an edit to an instance only its own.
  setFragments((draft) => {
    draft.f1!.blocks[0]!.props.heading = "Renamed";
    draft.f1!.blocks[0]!.slots!.children![0]!.props.body = "theirs, edited";
  });
  setDoc((draft) => {
    draft.blocks[1]!.props.overrides = { t: { type: "Text", props: { body: "second's own" } } };
  });
  flush();
  expect(root.innerHTML).toBe(section("Renamed", "mine", "Saw") + section("Renamed", "second's own", "Hammer") + missing);
  // The nodes are the same ones: the edits touched text, not structure.
  expect(root.querySelector("section")).toBe(first);

  // A parameter the fragment stops offering falls back to the fragment's value.
  setFragments((draft) => {
    draft.f1!.params = [{ block: "c", prop: "product" }];
  });
  flush();
  expect(root.innerHTML).toBe(section("Renamed", "theirs, edited", "Saw") + section("Renamed", "theirs, edited", "Hammer") + missing);
  dispose();
});

const Tone = createContext("plain");
const Toned = (props: { children: JSX.Element }) => (
  <aside>
    <Tone value="loud">{props.children}</Tone>
  </aside>
);
const ToneReader = (props: { label: string }) => <b>{`${props.label}:${useContext(Tone)}`}</b>;
const Twice = (props: { children: JSX.Element }) => (
  <>
    <main>{props.children}</main>
    <dialog>{props.children}</dialog>
  </>
);
const Shown = (props: { shown?: boolean; children: JSX.Element }) => <Show when={props.shown}>{<div>{props.children}</div>}</Show>;
const toned = defineConfig({
  types: [],
  components: [
    component(Twice, { name: "Twice", mode: "static", props: {}, slots: { children: {} } }),
    component(Shown, { name: "Shown", mode: "static", props: { shown: f.boolean() }, slots: { children: {} } }),
    component(Toned, { name: "Toned", mode: "static", props: {}, slots: { children: {} } }),
    component(ToneReader, { name: "ToneReader", mode: "static", props: { label: f.text({ required: true }) } }),
  ],
});

test("SAME-3: a slot's blocks see the contexts the component around them gives, and keep their nodes as blocks are added", () => {
  const root = document.createElement("div");
  const [doc, setDoc] = createStore<EditableDoc>({
    fields: {},
    blocks: [
      { id: "t", type: "Toned", props: {}, slots: { children: [{ id: "r1", type: "ToneReader", props: { label: "one" } }] } },
      { id: "r0", type: "ToneReader", props: { label: "out" } },
    ],
  });
  const dispose = render(() => <PreviewBlocks config={toned} blocks={doc.blocks} resolved={{}} registry={createBlockRegistry()} />, root);
  expect([...root.querySelectorAll("b")].map((node) => node.textContent)).toEqual(["one:loud", "out:plain"]);
  const first = root.querySelector("aside b");
  setDoc((draft) => {
    applyOp(draft, { type: "insert", parent: "t", slot: "children", index: 1, block: { id: "r2", type: "ToneReader", props: { label: "two" } } });
  });
  flush();
  expect([...root.querySelectorAll("aside b")].map((node) => node.textContent)).toEqual(["one:loud", "two:loud"]);
  expect(root.querySelector("aside b")).toBe(first);
  dispose();
});

test("SAME-3: a slot drawn in two places is drawn in both, as on the page, and the first is the block's", () => {
  const root = document.createElement("div");
  const registry = createBlockRegistry();
  const [doc, setDoc] = createStore<EditableDoc>({
    fields: {},
    blocks: [
      { id: "t", type: "Toned", props: {}, slots: { children: [{ id: "w", type: "Twice", props: {}, slots: { children: [{ id: "r", type: "ToneReader", props: { label: "chart" } }] } }] } },
      { id: "s", type: "Shown", props: { shown: true }, slots: { children: [{ id: "q", type: "ToneReader", props: { label: "kept" } }] } },
    ],
  });
  const dispose = render(() => <PreviewBlocks config={toned} blocks={doc.blocks} resolved={{}} registry={registry} />, root);
  flush();
  expect(root.querySelector("main")?.textContent).toBe("chart:loud");
  expect(root.querySelector("dialog")?.textContent).toBe("chart:loud");
  expect(registry.nodesOf("r")).toEqual([root.querySelector("main b")]);
  const edit = (op: Parameters<typeof applyOp>[1]) => {
    setDoc((draft) => {
      applyOp(draft, op);
    });
    flush();
  };
  edit({ type: "setProp", block: "r", path: ["label"], value: "bars" });
  expect([...root.querySelectorAll("main b, dialog b")].map((node) => node.textContent)).toEqual(["bars:loud", "bars:loud"]);
  expect(registry.nodesOf("r")).toEqual([root.querySelector("main b")]);

  // A place taken away and drawn again gets the block's nodes back.
  const kept = root.querySelector(":scope > div b");
  edit({ type: "setProp", block: "s", path: ["shown"], value: false });
  expect(root.querySelector(":scope > div b")).toBeNull();
  edit({ type: "setProp", block: "s", path: ["shown"], value: true });
  expect(root.querySelector(":scope > div b")).toBe(kept);
  expect(registry.nodesOf("q")).toEqual([kept]);
  dispose();
});
