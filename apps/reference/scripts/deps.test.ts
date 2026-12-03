import { expect, test } from "bun:test";
import type { Block } from "@cms/core";
import { createAssetLibrary, fileStorage, sharpTransformer } from "@cms/core/assets";
import { migrate } from "@cms/core/migrate";
import { createCms, ensureRegions, quote, tableName, type InvalidationEvent } from "@cms/core/server";
import { createTestDb } from "@cms/core/testing";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import config from "../cms.config";
import migrations from "../migrations";
import { globals } from "../src/globals";
import { seedDemo } from "../src/seed/demo";

// DEPS-3: never stale. Changes of every kind, each followed by a read of every page: a page whose read changed and that
// the change's purge didn't reach fails the run, which names the seed and the step to replay it (DEPS_SEED, DEPS_STEPS).
const SEED = Number(process.env.DEPS_SEED ?? 7301);
const STEPS = Number(process.env.DEPS_STEPS ?? 300);

type Data = Record<string, unknown>;
type Field = { kind: string; choices?: readonly (string | { value: string })[]; from?: unknown; targets?: readonly string[]; of?: Field; fields?: Record<string, Field>; options: { required?: boolean; multiline?: boolean } };

test("DEPS-3: after changes of every kind, every page whose read changed is among the pages the change purged", async () => {
  let state = SEED >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];

  const raw = await createTestDb();
  const media = await mkdtemp(join(tmpdir(), "cms-deps-"));
  try {
    await migrate(raw, config, migrations);
    const events: InvalidationEvent[] = [];
    const cms = createCms({ config, db: raw, migrations, onInvalidate: [(event) => void events.push(event)] });
    await seedDemo(cms, createAssetLibrary({ cms, storage: fileStorage({ dir: media, baseUrl: "/media" }), transformer: sharpTransformer() }));
    await ensureRegions(cms, config);

    // In the order the run first saw them, not by id: a new entry's id is random, and a seed replays the same steps.
    const order = new Map<string, number>();
    const entries = async () => {
      const rows = (await raw.query<{ id: string; type: string; published: boolean }>("select id, type, published_at is not null as published from cms_entries order by created_at, id")).rows;
      for (const row of rows) if (!order.has(row.id)) order.set(row.id, order.size);
      return rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    };
    const paths = async () => {
      const found: string[] = [];
      for (const type of config.pages.keys()) found.push(...(await raw.query<{ path: string }>(`select path from ${quote(tableName(type))} where stage = 'published'`)).rows.map((row) => row.path));
      return found;
    };
    const read = async (path: string) => {
      const { deps, ...result } = await cms.fetchPage(path, { globals });
      return { json: JSON.stringify(result), deps, page: result.page !== null };
    };
    const readAll = async (known: Iterable<string>) => new Map(await Promise.all([...new Set([...known, ...(await paths())])].map(async (path) => [path, await read(path)] as const)));

    let word = 0;
    const words = () => `w${(word++).toString(36)}`;
    const ids = (list: { id: string; type: string; published: boolean }[], targets: readonly string[]) => list.filter((entry) => targets.includes(entry.type)).map((entry) => entry.id);
    /** A new value for a field, or undefined when it has none to give. */
    const mutate = (field: Field, value: unknown, all: { id: string; type: string; published: boolean }[]): unknown => {
      switch (field.kind) {
        case "text":
          return `${typeof value === "string" ? value : ""} ${words()}`.trim();
        case "number":
          return (typeof value === "number" ? value : 0) + 1;
        case "boolean":
          return !value;
        case "date":
          return `2026-0${1 + Math.floor(random() * 9)}-1${Math.floor(random() * 9)}`;
        case "datetime":
          return `2026-0${1 + Math.floor(random() * 9)}-1${Math.floor(random() * 9)}T10:00:00.000Z`;
        case "select": {
          const choices = (field.choices ?? []).map((choice) => (typeof choice === "string" ? choice : choice.value)).filter((choice) => choice !== value);
          return pick(choices);
        }
        case "multiSelect": {
          const choice = pick((field.choices ?? []).map((each) => (typeof each === "string" ? each : each.value)));
          if (choice === undefined) return undefined;
          const now = Array.isArray(value) ? (value as string[]) : [];
          return now.includes(choice) ? now.filter((each) => each !== choice) : [...now, choice];
        }
        case "ref":
          return pick(ids(all, field.targets ?? []).filter((id) => id !== value)) ?? (field.options.required ? undefined : null);
        case "refs": {
          const now = Array.isArray(value) ? (value as string[]) : [];
          if (now.length > 0 && random() < 0.4) return now.slice(1);
          const next = pick(ids(all, field.targets ?? []).filter((id) => !now.includes(id)));
          return next ? [...now, next] : undefined;
        }
        case "link": {
          const page = pick(all.filter((entry) => config.pages.has(entry.type)).map((entry) => entry.id));
          return page ? { type: "internal", ref: page } : undefined;
        }
        case "richText":
          return { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: words() }] }] };
        case "array": {
          const now = Array.isArray(value) ? value : [];
          if (now.length > 0 && random() < 0.5) return now.slice(0, -1);
          const item = field.of ? mutate(field.of, undefined, all) : undefined;
          return item === undefined ? (now.length > 0 ? now.slice(0, -1) : undefined) : [...now, item];
        }
        case "object": {
          const name = pick(Object.keys(field.fields ?? {}));
          if (!name) return undefined;
          const current = (value && typeof value === "object" ? value : {}) as Data;
          const next = mutate(field.fields![name]!, current[name], all);
          return next === undefined ? undefined : { ...current, [name]: next };
        }
        case "json":
          return { n: words() };
        default:
          return undefined;
      }
    };
    /** Changes one prop of one block in the tree, in place; false when there was none to change. */
    const mutateBlocks = (blocks: Block[], all: { id: string; type: string; published: boolean }[]) => {
      const flat: Block[] = [];
      const walk = (list: Block[]) => {
        for (const block of list) {
          flat.push(block);
          for (const slot of Object.values(block.slots ?? {})) walk(slot as Block[]);
        }
      };
      walk(blocks);
      for (let attempt = 0; attempt < 6; attempt++) {
        const block = pick(flat);
        const props = Object.entries(config.components.get(block?.type ?? "")?.props ?? {});
        const prop = pick(props);
        if (!block || !prop) continue;
        const next = mutate(prop[1] as unknown as Field, block.props[prop[0]], all);
        if (next === undefined) continue;
        block.props[prop[0]] = next;
        return true;
      }
      return false;
    };

    const fields = [...config.types.values()].flatMap((def) => Object.keys(def.fields).map((name) => ({ type: def.name, name })));
    let turn = 0;
    const save = async (id: string, data: Data, published: boolean) => {
      await cms.save(id, data);
      if (published) await cms.publish(id);
    };
    const kinds: Record<string, (all: { id: string; type: string; published: boolean }[]) => Promise<string | undefined>> = {
      // Each field of each type in turn, on an entry of that type.
      async field(all) {
        const { type, name } = fields[turn++ % fields.length]!;
        const entry = pick(all.filter((each) => each.type === type));
        if (!entry) return undefined;
        const data = structuredClone((await cms.get(entry.id))!.data);
        const next = mutate(config.types.get(type)!.fields[name] as unknown as Field, data[name], all);
        if (next === undefined) return undefined;
        await save(entry.id, { ...data, [name]: next }, entry.published);
        return `${type}.${name} of ${entry.id}`;
      },
      async block(all) {
        const entry = pick(all.filter((each) => config.pages.has(each.type) || each.type === "fragment"));
        if (!entry) return undefined;
        const data = structuredClone((await cms.get(entry.id))!.data);
        if (!Array.isArray(data.blocks) || !mutateBlocks(data.blocks as Block[], all)) return undefined;
        await save(entry.id, data, entry.published);
        return `a block of ${entry.id}`;
      },
      async address(all) {
        const entry = pick(all.filter((each) => config.pages.has(each.type)));
        if (!entry) return undefined;
        const data = (await cms.get(entry.id))!.data;
        if (typeof data.path !== "string" || data.path === "/") return undefined;
        await save(entry.id, { ...data, path: `${data.path}-${words()}` }, entry.published);
        return `the address of ${entry.id}`;
      },
      async create(all) {
        const like = pick(all.filter((each) => each.published && !config.types.get(each.type)?.singleton && each.type !== "asset"));
        if (!like) return undefined;
        const data = structuredClone((await cms.get(like.id, "published"))!.data);
        if (typeof data.path === "string") data.path = `${data.path === "/" ? "" : data.path}/${words()}`;
        for (const unique of ["slug", "handle", "name"]) if (typeof data[unique] === "string") data[unique] = `${data[unique]}-${words()}`;
        const id = await cms.create(like.type, data);
        await cms.publish(id);
        return `a new ${like.type}`;
      },
      async unpublish(all) {
        const entry = pick(all.filter((each) => each.published && !each.id.startsWith("region-") && each.type !== "siteSettings"));
        if (!entry) return undefined;
        await cms.unpublish(entry.id);
        return `unpublished ${entry.id}`;
      },
      async publish(all) {
        const entry = pick(all.filter((each) => !each.published));
        if (!entry) return undefined;
        await cms.publish(entry.id);
        return `published ${entry.id}`;
      },
      async delete(all) {
        const entry = pick(all.filter((each) => !each.id.startsWith("region-") && each.type !== "siteSettings"));
        if (!entry) return undefined;
        await cms.delete(entry.id);
        return `deleted ${entry.id}`;
      },
      async scheduled(all) {
        const entry = pick(all.filter((each) => each.published && config.pages.has(each.type)));
        if (!entry) return undefined;
        const data = (await cms.get(entry.id))!.data;
        await cms.save(entry.id, { ...data, title: `${String(data.title ?? "")} ${words()}`.trim() });
        await cms.schedule(entry.id, "publish", new Date(Date.now() + 60_000));
        await cms.runScheduled(new Date(Date.now() + 120_000));
        return `a scheduled publish of ${entry.id}`;
      },
      async import(all) {
        const entry = pick(all.filter((each) => each.published && each.type === "product"));
        if (!entry) return undefined;
        const data = (await cms.get(entry.id, "published"))!.data;
        await cms.importEntries([{ id: entry.id, type: entry.type, data: { ...data, name: `${String(data.name)} ${words()}` }, published: true }]);
        return `an import of ${entry.id}`;
      },
      async redirect(all) {
        const page = pick(all.filter((each) => each.published && config.pages.has(each.type)));
        if (!page) return undefined;
        const from = `/old/${words()}`;
        await cms.redirects.add(from, { page: page.id });
        if (random() < 0.5) await cms.redirects.remove(from);
        return `a redirect to ${page.id}`;
      },
    };
    const weights: [string, number][] = [["field", 8], ["block", 6], ["address", 1], ["create", 2], ["unpublish", 1], ["publish", 1], ["delete", 1], ["scheduled", 1], ["import", 1], ["redirect", 1]];
    const total = weights.reduce((sum, [, weight]) => sum + weight, 0);

    let pages = await readAll([]);
    const stale: string[] = [];
    let changes = 0, refused = 0, purgedUnchanged = 0, purgedChanged = 0;
    for (let step = 0; step < STEPS && stale.length === 0; step++) {
      let roll = random() * total;
      const kind = weights.find(([, weight]) => (roll -= weight) < 0)![0];
      events.length = 0;
      let what: string | undefined;
      try {
        what = await kinds[kind]!(await entries());
        if (process.env.DEPS_DEBUG && step === STEPS - 1) console.log("last change:", kind, what, JSON.stringify(events));
      } catch {
        refused++;
      }
      if (what) changes++;
      const tags = new Set(events.flatMap((event) => event.tags));
      const now = await readAll(pages.keys());
      for (const [path, before] of pages) {
        if (!before.page) continue;
        const after = now.get(path)!;
        const purged = before.deps.some((tag) => tags.has(tag));
        if (before.json !== after.json && !purged) stale.push(`step ${step} (${what ?? kind}): ${path} changed and wasn't purged. Replay: DEPS_SEED=${SEED} DEPS_STEPS=${step + 1}${process.env.DEPS_DEBUG ? `\npurged: ${[...tags].join(" ")}\nread: ${before.deps.join(" ")}\ndiffers at: ${(() => { let i = 0; while (before.json[i] === after.json[i]) i++; return `${before.json.slice(Math.max(0, i - 300), i + 200)}\n=== now ===\n${after.json.slice(Math.max(0, i - 300), i + 200)}`; })()}` : ""}`);
        if (purged && before.json === after.json) purgedUnchanged++;
        else if (purged) purgedChanged++;
      }
      pages = now;
    }
    console.log(`DEPS-3, seed ${SEED}: ${changes} changes (${refused} refused), ${purgedChanged} purges of a page that changed, ${purgedUnchanged} of one that didn't.`);
    expect(stale).toEqual([]);
    expect(changes).toBeGreaterThan(STEPS / 2);
  } finally {
    await raw.close();
    await rm(media, { recursive: true, force: true });
  }
}, 600_000);

test("DEPS-1: a page that reaches an entry through a reference is purged only when what the reference reads changes", async () => {
  const raw = await createTestDb();
  try {
    await migrate(raw, config, migrations);
    const events: InvalidationEvent[] = [];
    const cms = createCms({ config, db: raw, migrations, onInvalidate: [(event) => void events.push(event)] });
    const doc = (text: string, marks?: unknown[]) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text, ...(marks ? { marks } : {}) }] }] });
    const made = async (type: string, data: Data, publish = true) => {
      const id = await cms.create(type, data);
      if (publish) await cms.publish(id);
      return id;
    };
    const category = await made("category", { name: "Kitchen", slug: "kitchen" });
    const product = await made("product", { name: "Kettle", slug: "kettle", price: 40, description: "Boils water.", category });
    const post = await made("blogPost", { title: "On kettles", slug: "on-kettles", body: doc("A post about kettles.") });
    const draft = await made("blogPost", { title: "Not yet", slug: "not-yet", body: doc("Still a draft.") }, false);
    const target = await made("landingPage", { title: "Linked", path: "/linked", blocks: [] });
    await made("landingPage", {
      title: "Cards",
      path: "/cards",
      blocks: [
        { id: "teaser", type: "PostTeaser", props: { post } },
        { id: "card", type: "ProductCard", props: { product } },
        { id: "text", type: "RichText", props: { body: doc("Linked page", [{ type: "link", attrs: { ref: target } }]) } },
      ],
    });
    // A save refuses a published page that points at a draft; an import loads it as the source had it.
    await cms.importEntries([{ id: "waiting", type: "landingPage", published: true, data: { title: "Waiting", path: "/waiting", blocks: [{ id: "teaser", type: "PostTeaser", props: { post: draft } }] } }]);

    /** Whether a change purges the page at a path, and whether the page reads differently after it. */
    const after = async (path: string, change: () => Promise<unknown>) => {
      const { deps, ...before } = await cms.fetchPage(path);
      events.length = 0;
      await change();
      const tags = new Set(events.flatMap((event) => event.tags));
      const { deps: _, ...now } = await cms.fetchPage(path);
      return { purged: deps.some((tag) => tags.has(tag)), changed: JSON.stringify(before) !== JSON.stringify(now) };
    };
    const edit = (id: string, fields: Data) => async () => {
      await cms.save(id, { ...(await cms.get(id))!.data, ...fields });
      await cms.publish(id);
    };

    // The owner's example: a card reads a post's title and address; its body is the post's own.
    expect(await after("/cards", edit(post, { body: doc("Rewritten.") }))).toEqual({ purged: false, changed: false });
    expect(await after("/cards", edit(post, { title: "On kettles, again" }))).toEqual({ purged: true, changed: true });
    // The same through a second reference: the card reads its product's category's name, and not its slug.
    expect(await after("/cards", edit(category, { slug: "kitchenware" }))).toEqual({ purged: false, changed: false });
    expect(await after("/cards", edit(category, { name: "Kitchenware" }))).toEqual({ purged: true, changed: true });
    expect(await after("/cards", edit(product, { description: "Boils water fast." }))).toEqual({ purged: false, changed: false });
    expect(await after("/cards", edit(product, { price: 45 }))).toEqual({ purged: true, changed: true });
    // A link in rich text reads its target's address only.
    expect(await after("/cards", edit(target, { title: "Linked, renamed" }))).toEqual({ purged: false, changed: false });
    expect(await after("/cards", edit(target, { path: "/linked-moved" }))).toEqual({ purged: true, changed: true });
    // A draft shows once it is published, and the page that refers to it is purged then.
    expect(await after("/waiting", () => cms.publish(draft))).toEqual({ purged: true, changed: true });
  } finally {
    await raw.close();
  }
}, 120_000);

test("DEPS-2: a list is purged when an entry joins or leaves it or changes what it filters on, sorts by or shows, and only where its filter's value is shared", async () => {
  const raw = await createTestDb();
  try {
    await migrate(raw, config, migrations);
    const events: InvalidationEvent[] = [];
    const cms = createCms({ config, db: raw, migrations, onInvalidate: [(event) => void events.push(event)] });
    const made = async (type: string, data: Data) => {
      const id = await cms.create(type, data);
      await cms.publish(id);
      return id;
    };
    const kitchen = await made("category", { name: "Kitchen", slug: "kitchen" });
    const garden = await made("category", { name: "Garden", slug: "garden" });
    const kettle = await made("product", { name: "Kettle", slug: "kettle", price: 40, description: "Boils water.", category: kitchen });
    await made("product", { name: "Pan", slug: "pan", price: 30, category: kitchen });
    const hose = await made("product", { name: "Hose", slug: "hose", price: 20, category: garden });
    const shelf = (category: string) => [{ id: "shelf", type: "ProductList", props: { heading: "Shelf", category } }];
    await made("landingPage", { title: "Kitchen", path: "/kitchen", blocks: shelf(kitchen) });
    await made("landingPage", { title: "Garden", path: "/garden", blocks: shelf(garden) });
    await made("landingPage", { title: "Plain", path: "/plain", blocks: [] });
    const kettlePage = await made("productPage", { title: "Kettle", path: "/products/kettle", product: kettle, blocks: [] });
    await made("productPage", { title: "Hose", path: "/products/hose", product: hose, blocks: [] });
    const paths = ["/kitchen", "/garden", "/plain", "/products/kettle", "/products/hose"];

    /** The pages a change purges, among those it is asked about. */
    const purges = async (change: () => Promise<unknown>) => {
      const read = await Promise.all(paths.map(async (path) => ({ path, deps: (await cms.fetchPage(path)).deps })));
      events.length = 0;
      await change();
      const tags = new Set(events.flatMap((event) => event.tags));
      return read.filter(({ deps }) => deps.some((tag) => tags.has(tag))).map(({ path }) => path);
    };
    const edit = (id: string, fields: Data) => async () => {
      await cms.save(id, { ...(await cms.get(id))!.data, ...fields });
      await cms.publish(id);
    };

    // A member's field no list reads purges no other page: only the product's own page, which shows it.
    expect(await purges(edit(kettle, { description: "Boils water fast." }))).toEqual(["/products/kettle"]);
    // A field the list shows purges only the lists of the same category.
    expect(await purges(edit(kettle, { price: 45 }))).toEqual(["/kitchen", "/products/kettle"]);
    // A new member, the same.
    expect(await purges(() => made("product", { name: "Whisk", slug: "whisk", price: 5, category: kitchen }))).toEqual(["/kitchen"]);
    // A member that moves leaves one list and joins the other.
    expect(await purges(edit(kettle, { category: garden }))).toEqual(["/kitchen", "/garden", "/products/kettle"]);
    // A page whose list holds only itself is purged by no other page's publish: its title, its address, a new page.
    expect(await purges(edit(kettlePage, { title: "Kettle, again" }))).toEqual(["/products/kettle"]);
    expect(await purges(edit(kettlePage, { path: "/products/kettle-2" }))).toEqual(["/products/kettle"]);
    paths[3] = "/products/kettle-2";
    expect(await purges(() => made("productPage", { title: "Kettle elsewhere", path: "/products/kettle-3", product: kettle, blocks: [] }))).toEqual(["/products/kettle-2"]);
    // A second page for the hose joins the hose page's list.
    expect(await purges(() => made("productPage", { title: "Hose elsewhere", path: "/products/hose-2", product: hose, blocks: [] }))).toEqual(["/products/hose"]);
  } finally {
    await raw.close();
  }
}, 120_000);
