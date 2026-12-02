import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { walkBlocks, type Block } from "../schema/blocks";
import { page } from "../schema/config";
import { f, type QueryList } from "../schema/fields";
import { fragmentType, type } from "../schema/types";
import { comp, setup } from "../test/fixture";

// SAME-1, SAME-2: a row a query returns reads the same in the editor's preview as on the published page. A story
// carries every kind of field a row can: an image, an image inside an object, a link, a list of links, rich text with a
// link and an image in it, and a reference.
//
// Where the two readings differ on purpose, nothing here compares: the page itself (the editor reads the draft being
// edited), a region with an unpublished draft (the editor shows it), the address (the editor has none), and an id in
// another system (answered by its source after the database, in both).
const author = type("author", { name: f.text({ required: true }) });
const story = type("story", {
  title: f.text({ required: true }),
  picture: f.image(),
  card: f.object({ caption: f.text(), picture: f.image() }),
  more: f.link(),
  links: f.array(f.link()),
  body: f.richText(),
  author: f.ref(author, { select: { name: true } }),
});
const everything = { title: true, picture: true, card: true, more: true, links: true, body: true, author: true } as const;
const shelf = comp("Shelf", { items: f.query(story, { select: everything, orderBy: { title: "asc" }, limit: 10 }) });
const landing = page("landing", {
  route: "/*path",
  fields: { title: f.text({ required: true }) },
  allow: ["Shelf"],
  queries: { stories: f.query(story, { select: everything, orderBy: { title: "asc" }, limit: 10 }) },
});
const config = defineConfig({ types: [fragmentType(), author, story], pages: [landing], components: [shelf] });

let ctx: Awaited<ReturnType<typeof setup>>;
let blocks: Block[] = [];
beforeAll(async () => {
  ctx = await setup(config);
  const { cms } = ctx;
  const photo = await cms.create("asset", { url: "/media/pier.jpg", width: 800, height: 600, alt: "A pier", mime: "image/jpeg" });
  await cms.publish(photo);
  const about = await cms.create("landing", { title: "About", path: "/about", blocks: [] });
  await cms.publish(about);
  const ada = await cms.create("author", { name: "Ada" });
  await cms.publish(ada);
  const link = { type: "internal", ref: about };
  await cms.publish(
    await cms.create("story", {
      title: "Ebb",
      picture: { asset: photo, alt: "Low tide" },
      card: { caption: "On the card", picture: { asset: photo } },
      more: link,
      links: [link, { type: "external", url: "https://example.org/" }],
      body: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Read " }, { type: "text", text: "about us", marks: [{ type: "link", attrs: { ref: about } }] }] },
          { type: "image", attrs: { asset: photo } },
        ],
      },
      author: ada,
    }),
  );
  const shelved = await cms.create("fragment", { name: "Shelved", blocks: [{ id: "fs", type: "Shelf", props: {} }], params: [] });
  await cms.publish(shelved);
  blocks = [
    { id: "s", type: "Shelf", props: {} },
    { id: "f1", type: "Fragment", props: { fragment: shelved } },
  ];
  await cms.publish(await cms.create("landing", { title: "Home", path: "/", blocks }));
});
afterAll(() => ctx.raw.close());

test("SAME-1 and SAME-2: a query's rows reach the preview as they reach the published page, from a block, a fragment and the page's own query", async () => {
  const { cms } = ctx;
  const published = (await cms.fetchPage("/")).page!;
  const onPage = [...walkBlocks(published.blocks)].filter((block) => block.type === "Shelf").map((block) => block.props.items);
  const { resolved } = await cms.resolveContent("landing", { title: "Home", path: "/", blocks });
  const inPreview = Object.entries(resolved)
    .filter(([path]) => path.endsWith("/items"))
    .map(([, [value]]) => value);
  // The block's own query, and the one inside the fragment.
  expect(Object.keys(resolved).filter((path) => path.endsWith("/items"))).toEqual(["blocks/s/items", "blocks/f1__fs/items"]);
  expect(inPreview).toEqual(onPage);
  expect(resolved["blocks/$page/stories"]![0]).toEqual(published.queries!.stories);

  // And what both give is opened: no value is left wrapped with its references.
  const [item] = (onPage[0] as QueryList<Record<string, unknown>>).items;
  expect(JSON.stringify(item)).not.toContain("$rich");
  expect(item).toMatchObject({
    picture: { asset: { url: "/media/pier.jpg" }, alt: "Low tide" },
    card: { caption: "On the card", picture: { asset: { url: "/media/pier.jpg" } } },
    more: { href: "/about" },
    links: [{ href: "/about" }, { href: "https://example.org/" }],
    author: { name: "Ada" },
  });
  const body = item!.body as { content: { content?: { marks?: { attrs: { href?: string } }[] }[]; attrs?: { asset?: { url?: string } } }[] };
  expect(body.content[0]!.content![1]!.marks![0]!.attrs.href).toBe("/about");
  expect(body.content[1]!.attrs!.asset).toMatchObject({ url: "/media/pier.jpg" });
});
