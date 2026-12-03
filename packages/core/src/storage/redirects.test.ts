import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { planMigration } from "../migrate/plan";
import { appliedSnapshot, applyMigration, writeMeta } from "../migrate/runner";
import { page } from "../schema/config";
import { f } from "../schema/fields";
import { AccessDeniedError } from "../server";
import { comp, setup } from "../test/fixture";
import { createRedirectMap } from "../cache/redirect-map";
import { parseRedirectFile, redirectFileLine, redirectPath } from "./redirects";

const landing = page("landing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: [comp("Text", { body: f.text() })] });
const config = defineConfig({ pages: [landing], components: [comp("Text", { body: f.text() })], access: { "*": { publish: ({ user }) => user?.role === "admin" } } });

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup(config);
});
afterAll(() => ctx.raw.close());
const publish = async (path: string, title = path) => {
  const id = await ctx.cms.create("landing", { title, path, blocks: [] });
  await ctx.cms.publish(id);
  return id;
};
const moveTo = async (id: string, path: string) => {
  await ctx.cms.save(id, { title: path, path, blocks: [] });
  await ctx.cms.publish(id);
};
const added = async (from: string, to: string | { page: string }) => {
  const result = await ctx.cms.redirects.add(from, to);
  if (!result.ok) throw new Error(result.problem);
  return result.redirect;
};

describe("REDIR-1: redirects a person registers", () => {
  test("REDIR-1: a redirect leads to a page, and follows it when it moves, or to an address; a moved page's are marked as made by a move", async () => {
    const id = await publish("/r1-guide");
    const toPage = await added("/r1-old-guide", "/r1-guide");
    expect(toPage).toMatchObject({ path: "/r1-old-guide", target: id, url: null, to: "/r1-guide", madeBy: "person" });
    expect(await added("/r1-by-id", { page: id })).toMatchObject({ target: id, to: "/r1-guide" });
    expect(await added("/r1-filtered", "/r1-guide?tab=2")).toMatchObject({ target: null, url: "/r1-guide?tab=2" });
    expect(await added("/r1-elsewhere", "https://example.org/a")).toMatchObject({ target: null, url: "https://example.org/a" });

    await moveTo(id, "/r1-guide-moved");
    expect(await ctx.cms.redirects.resolve("/r1-old-guide")).toBe("/r1-guide-moved");
    expect(await ctx.cms.redirects.resolve("/r1-by-id")).toBe("/r1-guide-moved");
    // The address with a query led to where the page was: it goes on to where it is, in one answer.
    expect(await ctx.cms.redirects.resolve("/r1-filtered")).toBe("/r1-guide-moved?tab=2");
    expect(await ctx.cms.redirects.resolve("/r1-elsewhere")).toBe("https://example.org/a");
    const moved = (await ctx.cms.redirects.list({ search: "/r1-guide" })).find((row) => row.path === "/r1-guide");
    expect(moved).toMatchObject({ target: id, madeBy: "move" });
    expect((await ctx.cms.redirects.leadingTo(id)).map((row) => row.path)).toEqual(["/r1-by-id", "/r1-filtered", "/r1-guide", "/r1-old-guide"]);

    expect(await ctx.cms.redirects.remove("/r1-by-id")).toBe(true);
    expect(await ctx.cms.redirects.resolve("/r1-by-id")).toBeNull();
    expect(await ctx.cms.redirects.remove("/r1-by-id")).toBe(false);
  });

  test("REDIR-1: what can't work is refused with why: a path that isn't one, a missing page, a loop", async () => {
    await publish("/r1b-here");
    const problem = async (from: string, to: string) => {
      const result = await ctx.cms.redirects.add(from, to);
      return result.ok ? null : result.problem;
    };
    expect(await problem("r1b-no-slash", "/r1b-here")).toMatch(/starts with \//);
    expect(await problem("https://example.org/x", "/r1b-here")).toMatch(/starts with \//);
    expect(await problem("/r1b-a", "/r1b-nothing")).toBe("Nothing is published at /r1b-nothing.");
    expect(await problem("/r1b-a", "javascript:alert(1)")).toMatch(/full web address/);
    expect(await problem("/r1b-a", "/r1b-a")).toMatch(/its own address/);
    // A chain is stored as its end, so a loop takes a page that leaves.
    const leaving = await publish("/r1b-leaving");
    await added("/r1b-b", "/r1b-leaving?x=1");
    await ctx.cms.unpublish(leaving);
    expect(await problem("/r1b-leaving", "/r1b-b")).toBe("This would send visitors in a circle: /r1b-b leads back to /r1b-leaving.");
  });

  test("REDIR-1: a database from before version 10 keeps its redirects, marked as made by a move", async () => {
    const fresh = await setup(config);
    try {
      const { db } = fresh;
      const id = await fresh.cms.create("landing", { title: "Kept", path: "/kept", blocks: [] });
      await fresh.cms.publish(id);
      // The table as version 9 had it, with a row a move left.
      await db.query("alter table cms_redirects drop constraint cms_redirects_one_target");
      await db.query("drop index cms_redirects_target_idx");
      await db.query("alter table cms_redirects drop column to_url, drop column made_by, drop column created_by");
      await db.query("alter table cms_redirects alter column target_id set not null");
      await db.query("insert into cms_redirects (path, target_id) values ('/was-here', $1)", [id]);
      const { rows: later } = await db.query<{ indexname: string }>("select indexname from pg_indexes where indexname like '%\\_trgm\\_idx' or indexname like '%\\_path\\_tree\\_idx'");
      for (const { indexname } of later) await db.query(`drop index "${indexname}"`);
      await db.query("drop table cms_folders");
      await db.query("drop table cms_purges, cms_purge_targets");
      await db.query("alter table cms_entries drop column draft_base");
      await writeMeta(db, "snapshot", { ...(await appliedSnapshot(db)), system: 9 });
      const plan = await planMigration(config, await appliedSnapshot(db));
      await applyMigration(db, { id: "registered_redirects", ...plan });
      expect(await fresh.cms.redirects.list()).toEqual([expect.objectContaining({ path: "/was-here", target: id, to: "/kept", madeBy: "move" })]);
      expect(await fresh.cms.redirects.resolve("/was-here")).toBe("/kept");
    } finally {
      await fresh.raw.close();
    }
  });

  test("REDIR-1: who may publish may change redirects; others can read them", async () => {
    await publish("/r1c-here");
    const editor = ctx.cms.as({ id: "ed", role: "editor" });
    const admin = ctx.cms.as({ id: "ad", role: "admin" });
    expect(await editor.redirects.mayChange()).toBe(false);
    expect(await admin.redirects.mayChange()).toBe(true);
    await expect(editor.redirects.add("/r1c-old", "/r1c-here")).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(editor.redirects.importLines([{ line: 1, from: "/r1c-old", to: "/r1c-here" }])).rejects.toBeInstanceOf(AccessDeniedError);
    const made = await admin.redirects.add("/r1c-old", "/r1c-here");
    expect(made.ok && made.redirect.createdBy).toBe("ad");
    await expect(editor.redirects.remove("/r1c-old")).rejects.toBeInstanceOf(AccessDeniedError);
    expect((await editor.redirects.list({ search: "r1c" })).map((row) => row.path)).toEqual(["/r1c-old"]);
  });
});

describe("REDIR-3: many at once", () => {
  test("REDIR-3: a file's lines are read as CSV, with a heading, comments and quoted values", () => {
    const { lines, problems } = parseRedirectFile('from,to\n# a comment\n/a, /b\n\n"/c", "/d?x=1,2"\n/e\n');
    expect(lines).toEqual([
      { line: 3, from: "/a", to: "/b" },
      { line: 5, from: "/c", to: "/d?x=1,2" },
    ]);
    expect(problems).toEqual([{ line: 6, text: "/e", reason: "isn't two values, from and to" }]);
    expect(redirectFileLine("/c", "/d?x=1,2")).toBe('/c,"/d?x=1,2"');
    expect(parseRedirectFile(redirectFileLine("/c", 'say "hi"')).lines[0]).toMatchObject({ from: "/c", to: 'say "hi"' });
  });

  test("REDIR-3: an import stores each line, changes nothing the second time, stores a chain as its end, and reports what it leaves out", async () => {
    const id = await publish("/r3-target");
    await publish("/r3-page");
    const { lines } = parseRedirectFile(
      [
        "from,to",
        "/r3-first,/r3-second",
        "/r3-second/,/r3-target",
        "/r3-query,/r3-first?utm=x",
        "/r3-away,https://example.org/r3",
        "/r3-page,/r3-target",
        "/r3-missing,/r3-nowhere",
        "/r3-loop-a,/r3-loop-b",
        "/r3-loop-b,/r3-loop-a",
        "/r3-first,/r3-target",
      ].join("\n"),
    );
    const first = await ctx.cms.redirects.importLines(lines);
    expect(first.added.sort()).toEqual(["/r3-away", "/r3-first", "/r3-query", "/r3-second"]);
    expect(first.skipped.map((line) => [line.line, line.reason])).toEqual([
      [10, "/r3-first is redirected on line 2 already"],
      [6, "/r3-page is the address of a published page, which always comes first."],
      [7, "Nothing is published at /r3-nowhere."],
      [8, "it makes a loop through /r3-loop-a"],
      [9, "it makes a loop through /r3-loop-b"],
    ]);
    // The chain is stored as its end: the page, or the page with the query.
    const rows = await ctx.cms.redirects.list({ search: "/r3-" });
    expect(rows.find((row) => row.path === "/r3-first")).toMatchObject({ target: id, url: null });
    expect(rows.find((row) => row.path === "/r3-query")).toMatchObject({ target: null, url: "/r3-target?utm=x" });

    const again = await ctx.cms.redirects.importLines(lines);
    expect(again.added).toEqual([]);
    expect(again.changed).toEqual([]);
    expect(again.unchanged.sort()).toEqual(["/r3-away", "/r3-first", "/r3-query", "/r3-second"]);

    const exported = await ctx.cms.redirects.exportLines();
    expect(exported.lines.filter((line) => line.from.startsWith("/r3-"))).toEqual([
      { from: "/r3-away", to: "https://example.org/r3" },
      { from: "/r3-first", to: "/r3-target" },
      { from: "/r3-query", to: "/r3-target?utm=x" },
      { from: "/r3-second", to: "/r3-target" },
    ]);
    // What was written reads back as the same redirects.
    const reread = await ctx.cms.redirects.importLines(exported.lines.map((line, index) => ({ line: index + 1, ...line })));
    expect(reread.added).toEqual([]);
    expect(reread.changed).toEqual([]);
  });
});

describe("REDIR-4: the rules", () => {
  test("REDIR-4: a published page always wins over a redirect at the same path", async () => {
    await publish("/r4-target");
    await added("/r4-spot", "/r4-target");
    expect(await ctx.cms.redirects.resolve("/r4-spot")).toBe("/r4-target");
    const id = await publish("/r4-spot");
    expect(await ctx.cms.redirects.resolve("/r4-spot")).toBeNull();
    expect((await ctx.cms.fetchPage("/r4-spot")).page?.id).toBe(id);
    const refused = await ctx.cms.redirects.add("/r4-spot", "/r4-target");
    expect(refused.ok).toBe(false);
  });

  test("REDIR-4: a redirect matches with or without a closing slash, and keeps the request's query", async () => {
    await publish("/r4b-target");
    await added("/r4b-old/", "/r4b-target");
    await added("/r4b-tagged", "/r4b-target?from=old#top");
    expect(await ctx.cms.redirects.resolve("/r4b-old")).toBe("/r4b-target");
    expect(await ctx.cms.redirects.resolve("/r4b-old/")).toBe("/r4b-target");
    expect(await ctx.cms.redirects.resolve("/r4b-old//", "?utm_source=mail")).toBe("/r4b-target?utm_source=mail");
    expect(await ctx.cms.redirects.resolve("/r4b-tagged/", "?utm_source=mail")).toBe("/r4b-target?from=old&utm_source=mail#top");
  });

  test("REDIR-4: a redirect never answers with a redirect to another redirect", async () => {
    const id = await publish("/r4c-end");
    await added("/r4c-middle", "/r4c-end");
    // Added to a redirect, it is stored as the redirect's end.
    expect(await added("/r4c-start", "/r4c-middle")).toMatchObject({ target: id, to: "/r4c-end" });
    // An address that led to a page that moves leads on to where it is.
    const other = await publish("/r4c-spot");
    await added("/r4c-later", "/r4c-spot?x=1");
    expect(await ctx.cms.redirects.resolve("/r4c-later")).toBe("/r4c-spot?x=1");
    await moveTo(other, "/r4c-spot-moved");
    expect((await ctx.cms.redirects.list({ search: "/r4c-later" }))[0]).toMatchObject({ url: "/r4c-spot-moved?x=1" });
    expect(await ctx.cms.redirects.resolve("/r4c-later", "?y=2")).toBe("/r4c-spot-moved?x=1&y=2");
    await added("/r4c-spot-moved-too", "/r4c-later");
    expect(await ctx.cms.redirects.resolve("/r4c-spot-moved-too")).toBe("/r4c-spot-moved?x=1");
    // Whatever was stored, the answer is the end, or nothing for a loop.
    for (const row of await ctx.cms.redirects.list({ search: "/r4c-" })) {
      const answer = await ctx.cms.redirects.resolve(row.path);
      if (answer) expect(await ctx.cms.redirects.resolve(answer.split("?")[0]!)).toBeNull();
    }
    // Rows stored as a chain, as no write here makes them, are still answered with their end.
    await ctx.db.query("insert into cms_redirects (path, to_url) values ('/r4c-raw-a', '/r4c-raw-b?a=1'), ('/r4c-raw-b', '/r4c-raw-c'), ('/r4c-raw-c', '/r4c-end#part')");
    expect(await ctx.cms.redirects.resolve("/r4c-raw-a", "?q=2")).toBe("/r4c-end?a=1&q=2#part");
    await ctx.db.query("insert into cms_redirects (path, to_url) values ('/r4c-loop-a', '/r4c-loop-b'), ('/r4c-loop-b', '/r4c-loop-a')");
    expect(await ctx.cms.redirects.resolve("/r4c-loop-a")).toBeNull();
  });

  test("REDIR-4: removing a page removes the redirects that led to it, and the addresses that end at it", async () => {
    const id = await publish("/r4d-page");
    const keep = await publish("/r4d-other");
    await added("/r4d-old", "/r4d-page");
    await added("/r4d-query", "/r4d-page?tab=1");
    await added("/r4d-unrelated", "/r4d-other");
    await moveTo(id, "/r4d-page-now");
    expect((await ctx.cms.redirects.leadingTo(id)).map((row) => row.path)).toEqual(["/r4d-old", "/r4d-page", "/r4d-query"]);
    await ctx.cms.delete(id);
    expect((await ctx.cms.redirects.list({ search: "/r4d-" })).map((row) => row.path)).toEqual(["/r4d-unrelated"]);
    expect((await ctx.cms.redirects.leadingTo(keep)).map((row) => row.path)).toEqual(["/r4d-unrelated"]);
  });

  test("REDIR-4: a redirect to another site is only ever one a person registered: a request can't make one up", async () => {
    await publish("/r4e-page");
    await added("/r4e-away", "https://example.org/landing");
    expect(await ctx.cms.redirects.resolve("/r4e-away", "?next=//evil.example")).toBe("https://example.org/landing?next=//evil.example");
    for (const path of ["//evil.example", "//evil.example/", "/\\evil.example", "/%2F%2Fevil.example", "/%5Cevil.example", "https://evil.example", "/r4e-away/../..//evil.example"]) {
      expect(await ctx.cms.redirects.resolve(path)).toBeNull();
      expect(await ctx.cms.redirects.resolve(path, "?to=https://evil.example")).toBeNull();
    }
    // An address on this site stays on it, whatever the query adds.
    await added("/r4e-local", "/r4e-page");
    for (const search of ["?//evil.example", "?@evil.example", "?x=1#//evil.example"]) {
      const answer = (await ctx.cms.redirects.resolve("/r4e-local", search))!;
      expect(new URL(answer, "https://site.example").origin).toBe("https://site.example");
    }
    // A registration can't be made to look like this site's when it isn't.
    expect(redirectPath("//evil.example")).toBeNull();
    expect(redirectPath("/\\evil.example")).toBeNull();
    for (const to of ["//evil.example", "/\\evil.example", "\\\\evil.example"]) {
      const result = await ctx.cms.redirects.add("/r4e-made-up", to);
      expect(result.ok).toBe(false);
    }
  });
});

describe("REDIR-7: where redirects end, for drawing links", () => {
  test("REDIR-7: ends gives each redirect's end, following a page that moved, and leaves out one under a published page or to an unpublished page", async () => {
    const id = await publish("/r7-harbor");
    await added("/r7-old-harbor", { page: id });
    await added("/r7-elsewhere", "https://example.org/r7?x=1");
    const gone = await publish("/r7-gone");
    await added("/r7-to-gone", { page: gone });
    await ctx.cms.unpublish(gone);
    await moveTo(id, "/r7-harbor-new");
    const ends = await ctx.cms.redirects.ends();
    expect(ends.get("/r7-old-harbor")).toBe("/r7-harbor-new");
    expect(ends.get("/r7-harbor")).toBe("/r7-harbor-new");
    expect(ends.get("/r7-elsewhere")).toBe("https://example.org/r7?x=1");
    expect(ends.has("/r7-to-gone")).toBe(false);
    // A page published at a redirect's path takes its place.
    await publish("/r7-old-harbor");
    expect((await ctx.cms.redirects.ends()).has("/r7-old-harbor")).toBe(false);
  });

  test("REDIR-7: a change to the redirects is signalled once, an import of many lines once, and nothing for a change that changes nothing", async () => {
    await publish("/r7-signal");
    let heard = 0;
    const stop = ctx.cms.onRedirectsChange(() => heard++);
    try {
      await added("/r7-signal-a", "/r7-signal");
      expect(heard).toBe(1);
      await ctx.cms.redirects.importLines(Array.from({ length: 12 }, (_, at) => ({ line: at + 1, from: `/r7-many-${at}`, to: "/r7-signal" })));
      expect(heard).toBe(2);
      await ctx.cms.redirects.importLines([{ line: 1, from: "/r7-many-0", to: "/r7-signal" }]);
      await added("/r7-signal-a", "/r7-signal");
      expect(heard).toBe(2);
      await ctx.cms.redirects.remove("/r7-signal-a");
      expect(heard).toBe(3);
    } finally {
      stop();
    }
  });

  test("REDIR-7: the map of ends counts a change once, however many redirects it changed, and a reread that finds none counts nothing", async () => {
    await publish("/r7-map");
    const changes: number[] = [];
    const map = createRedirectMap(() => ctx.cms.redirects.ends(), { onChange: (version) => changes.push(version) });
    await map.ready;
    expect(map.lookup("/r7-map-old")).toBeUndefined();
    await ctx.cms.redirects.importLines([
      { line: 1, from: "/r7-map-old", to: "/r7-map" },
      { line: 2, from: "/r7-map-older", to: "/r7-map-old" },
    ]);
    expect(await map.refresh()).toBe(true);
    expect(map.lookup("/r7-map-old")).toBe("/r7-map");
    expect(map.lookup("/r7-map-older")).toBe("/r7-map");
    expect(await map.refresh()).toBe(false);
    expect(changes).toEqual([1]);
    expect(map.version).toBe(1);
    map.stop();
  });
});

test("REDIR-8: an edit applies adding's rules, keeps who made it, changes nothing when nothing changed, and replaces the old address", async () => {
  const id = await publish("/r8-page");
  await publish("/r8-taken");
  const made = await ctx.cms.redirects.add("/r8-old", "/r8-page", { madeBy: "import" });
  if (!made.ok) throw new Error(made.problem);
  await added("/r8-other", "https://example.org/o");

  expect(await ctx.cms.redirects.edit("/r8-old", "/r8-old", { page: id })).toMatchObject({ ok: true, changed: false });
  expect(await ctx.cms.redirects.edit("/r8-old", "/r8-taken", "/r8-page")).toEqual({ ok: false, problem: "/r8-taken is the address of a published page, which always comes first." });
  expect(await ctx.cms.redirects.edit("/r8-old", "/r8-other", "/r8-page")).toMatchObject({ ok: false });
  expect(await ctx.cms.redirects.edit("/r8-old", "/r8-old", "/r8-nowhere")).toEqual({ ok: false, problem: "Nothing is published at /r8-nowhere." });
  expect(await ctx.cms.redirects.edit("/r8-old", "/r8-old", "/r8-old")).toEqual({ ok: false, problem: "A redirect can't lead to its own address." });
  // A refused edit leaves the redirect as it was.
  expect(await ctx.cms.redirects.resolve("/r8-old")).toBe("/r8-page");

  const moved = await ctx.cms.redirects.edit("/r8-old", "/r8-new", "https://example.org/n");
  expect(moved).toMatchObject({ ok: true, changed: true, redirect: { path: "/r8-new", url: "https://example.org/n", madeBy: "import", createdAt: made.redirect.createdAt } });
  expect(await ctx.cms.redirects.resolve("/r8-old")).toBeNull();
});

describe("TABLE-3: redirects are paged, searched and sorted by the server", () => {
  test("TABLE-3: a page of redirects, the words found in either address, in the order asked, with how many match in all", async () => {
    await publish("/t3-target");
    for (const n of [1, 2, 3, 4, 5]) await added(`/t3-from-${n}`, n % 2 === 0 ? "/t3-target" : `https://example.com/t3-${n}`);
    const first = await ctx.cms.redirects.page({ search: "t3-", sort: { column: "path", direction: "desc" }, limit: 2, offset: 0 });
    expect(first.total).toBe(5);
    expect(first.rows.map((row) => row.path)).toEqual(["/t3-from-5", "/t3-from-4"]);
    const last = await ctx.cms.redirects.page({ search: "t3-", sort: { column: "path", direction: "desc" }, limit: 2, offset: 4 });
    expect(last.rows.map((row) => row.path)).toEqual(["/t3-from-1"]);
    // Found by where it leads too.
    expect((await ctx.cms.redirects.page({ search: "example.com/t3-3", limit: 10, offset: 0 })).rows.map((row) => row.path)).toEqual(["/t3-from-3"]);
    // An underscore or a percent sign is looked for as written.
    expect((await ctx.cms.redirects.page({ search: "t3_", limit: 10, offset: 0 })).total).toBe(0);
  });

  test("CHOOSE-5: a search of several words finds the redirects with all of them, in either address, in any order", async () => {
    // A word of where it is from and a word of where it leads, given the other way round.
    expect((await ctx.cms.redirects.page({ search: "example.com from-3", limit: 10, offset: 0 })).rows.map((row) => row.path)).toEqual(["/t3-from-3"]);
    expect((await ctx.cms.redirects.page({ search: "t3-target from", limit: 10, offset: 0 })).rows.map((row) => row.path)).toEqual(["/t3-from-2", "/t3-from-4"]);
    expect((await ctx.cms.redirects.page({ search: "t3-from nowhere", limit: 10, offset: 0 })).total).toBe(0);
    expect((await ctx.cms.redirects.list({ search: "example.com from-3" })).map((row) => row.path)).toEqual(["/t3-from-3"]);
  });
});
