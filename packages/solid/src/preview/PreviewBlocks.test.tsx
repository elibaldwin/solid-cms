import { applyOp, createBlock, defineConfig, f, type, type Block, type EditableDoc, type ResolvedRefs } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { render } from "@solidjs/web";
import { For, createStore, flush } from "solid-js";
import { expect, test } from "vitest";
import { component } from "../component";
import { PreviewBlocks } from "./PreviewBlocks";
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
  expect(placeholder.textContent).toBe('Unknown component "Carousel3000". It is left out of the published page.');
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
