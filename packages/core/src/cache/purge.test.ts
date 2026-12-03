import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { ConfigError } from "../schema/config";
import { comp, input, setup } from "../test/fixture";
import { purgeCommand } from "../purge-command";
import { ALL, cloudflare, createPurgeQueue, purgeTargetsFromEnv, retryAfterMs, tagOf, webhook, type PurgeTarget } from "./purge";

// PURGE-1 and PURGE-2, against a stand-in for Cloudflare's API that records what it was sent: no test calls Cloudflare.
const ZONE = "zone-for-tests";
const TOKEN = "token-for-tests";
interface Call {
  path: string;
  authorization: string | null;
  body: { tags?: string[]; purge_everything?: boolean; everything?: boolean };
}
const calls: Call[] = [];
let refusing = 0;
const standIn = Bun.serve({
  port: 0,
  async fetch(request) {
    calls.push({ path: new URL(request.url).pathname, authorization: request.headers.get("authorization"), body: (await request.json()) as Call["body"] });
    if (refusing > 0) {
      refusing--;
      return Response.json({ success: false, errors: [{ code: 10000 }] }, { status: 500 });
    }
    return Response.json({ success: true, errors: [] });
  },
});
const api = `http://localhost:${standIn.port}`;
const target = (rate = { calls: 50, seconds: 1 }) => cloudflare({ zone: ZONE, token: TOKEN, api, rate });

let clock = Date.parse("2026-12-03T12:00:00Z");
const now = () => clock;
const tick = (ms: number) => void (clock += ms);

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterEach(async () => {
  calls.length = 0;
  refusing = 0;
  await ctx.raw.query("delete from cms_purges");
  await ctx.raw.query("delete from cms_purge_targets");
});
afterAll(async () => {
  await standIn.stop(true);
  await ctx.raw.close();
});

const names = (count: number, prefix = "entry") => Array.from({ length: count }, (_, at) => `${prefix}-${at}`);
const sentTags = () => new Set(calls.flatMap((call) => call.body.tags ?? []));

test("PURGE-1: Cloudflare is sent its tags with a bearer token at the zone's purge address; everything is purge_everything", async () => {
  const queue = createPurgeQueue(ctx.db, [target()], { now });
  await queue.add(["prod-1", "a:/about"]);
  expect(await queue.drain()).toBe(1);
  expect(calls).toEqual([{ path: `/client/v4/zones/${ZONE}/purge_cache`, authorization: `Bearer ${TOKEN}`, body: { tags: expect.arrayContaining([tagOf("prod-1"), tagOf("a:/about"), ALL]) } }]);
  expect(calls[0]!.body.tags).toHaveLength(3);
  await queue.addEverything();
  expect(await queue.drain()).toBe(1);
  expect(calls[1]!.body).toEqual({ purge_everything: true });
});

test("PURGE-2: tags from changes close together are merged, and 250 tags go as three calls within the batch", async () => {
  const queue = createPurgeQueue(ctx.db, [target()], { now });
  await queue.add(names(150));
  await queue.add(names(250));
  expect(await queue.waiting()).toEqual({ cloudflare: 250 });
  expect(await queue.drain()).toBe(3);
  expect(calls.every((call) => call.body.tags!.length <= 100 && call.body.tags!.includes(ALL))).toBe(true);
  expect(sentTags()).toEqual(new Set([...names(250).map(tagOf), ALL]));
  expect(await queue.waiting()).toEqual({ cloudflare: 0 });
});

test("PURGE-2: a refused call is sent again, further apart each time, and reported once when it has failed for long", async () => {
  const reports: string[] = [];
  const queue = createPurgeQueue(ctx.db, [target()], { now, report: (message) => void reports.push(message), reportAfterMs: 60_000 });
  await queue.add(names(3));
  refusing = 5;
  expect(await queue.drain()).toBe(1);
  // Not again until its time comes, which grows: 5 s, 10 s, 20 s, 40 s.
  expect(await queue.drain()).toBe(0);
  for (const failures of [1, 2, 3, 4]) {
    expect(reports).toEqual([]);
    tick(retryAfterMs(failures) - 1);
    expect(await queue.drain()).toBe(0);
    tick(1);
    expect(await queue.drain()).toBe(1);
  }
  // Failing since 75 s, past the minute: reported once, without the zone or the token.
  expect(reports).toEqual(["Purges to cloudflare have failed for 75 seconds: Cloudflare answered 500. 3 tags wait, and go once it answers."]);
  tick(retryAfterMs(5));
  // Then it answers.
  expect(await queue.drain()).toBe(1);
  expect(reports).toHaveLength(1);
  expect(calls).toHaveLength(6);
  expect(calls.every((call) => call.body.tags!.length === 4)).toBe(true);
  expect(await queue.waiting()).toEqual({ cloudflare: 0 });
});

test("PURGE-2: tags queued before a restart are sent after it, and two processes sending at once send each tag at least once", async () => {
  const before = createPurgeQueue(ctx.db, [target()], { now });
  await before.add(names(120, "kept"));
  // The process stops; another starts on the same database.
  const after = createPurgeQueue(ctx.db, [target()], { now });
  expect(await after.drain()).toBe(2);
  expect(sentTags()).toEqual(new Set([...names(120, "kept").map(tagOf), ALL]));

  calls.length = 0;
  const one = createPurgeQueue(ctx.db, [target({ calls: 100, seconds: 1 })], { now });
  const two = createPurgeQueue(ctx.db, [target({ calls: 100, seconds: 1 })], { now });
  await one.add(names(1000, "both"));
  await Promise.all([one.drain(), two.drain(), one.drain()]);
  expect(sentTags()).toEqual(new Set([...names(1000, "both").map(tagOf), ALL]));
  expect(await one.waiting()).toEqual({ cloudflare: 0 });
});

test("PURGE-2: a slow rate is kept to, and a backlog waits: it never becomes a full purge by itself", async () => {
  const queue = createPurgeQueue(ctx.db, [target({ calls: 2, seconds: 60 })], { now });
  await queue.add(names(495));
  expect(await queue.drain()).toBe(2);
  expect(await queue.drain()).toBe(0);
  tick(29_000);
  expect(await queue.drain()).toBe(0);
  tick(1_000);
  expect(await queue.drain()).toBe(1);
  tick(60_000);
  expect(await queue.drain()).toBe(2);
  expect(calls).toHaveLength(5);
  expect(calls.some((call) => call.body.purge_everything)).toBe(false);
  expect(sentTags()).toEqual(new Set([...names(495).map(tagOf), ALL]));
});

test("PURGE-2: a full purge takes what was waiting with it; a tag queued again while a call is under way goes again", async () => {
  const queue = createPurgeQueue(ctx.db, [target()], { now });
  await queue.add(names(300));
  await queue.addEverything();
  expect(await queue.drain()).toBe(1);
  expect(calls.map((call) => call.body)).toEqual([{ purge_everything: true }]);

  calls.length = 0;
  let again: Promise<void> | undefined;
  const slow: PurgeTarget = { ...target(), async send(purge) {
    again ??= queue.add(["entry-1"]);
    await again;
    await target().send(purge);
  } };
  const racing = createPurgeQueue(ctx.db, [slow], { now });
  await racing.add(["entry-1", "entry-2"]);
  expect(await racing.drain()).toBe(2);
  expect(calls.map((call) => call.body.tags!.length)).toEqual([3, 2]);
});

test("PURGE-1: the webhook adapter posts its tags or everything, and both headers are what a page carries with it", async () => {
  const queue = createPurgeQueue(ctx.db, [webhook(`${api}/hook`)], { now });
  expect(queue.targets[0]!.headers.map((header) => header.name)).toEqual(["Cache-Tag", "Surrogate-Key"]);
  await queue.add(["prod-1"]);
  await queue.addEverything();
  await queue.drain();
  await queue.add(["prod-2"]);
  await queue.drain();
  expect(calls.map((call) => [call.path, call.body])).toEqual([
    ["/hook", { everything: true }],
    ["/hook", { tags: [tagOf("prod-2"), ALL] }],
  ]);
});

test("PURGE-1: the targets come from the environment, none when none is set; a refusal never shows the zone or the token", async () => {
  expect(purgeTargetsFromEnv({})).toEqual([]);
  expect(() => purgeTargetsFromEnv({ CMS_CLOUDFLARE_ZONE: ZONE })).toThrow(ConfigError);
  const [made] = purgeTargetsFromEnv({ CMS_CLOUDFLARE_ZONE: ZONE, CMS_CLOUDFLARE_TOKEN: TOKEN, CMS_CLOUDFLARE_RATE: "50/1s", CMS_CLOUDFLARE_API: api });
  expect(made).toMatchObject({ name: "cloudflare", batch: 100, rate: { calls: 50, seconds: 1 }, budget: { bytes: 16 * 1024 } });
  expect(purgeTargetsFromEnv({ CMS_CLOUDFLARE_ZONE: ZONE, CMS_CLOUDFLARE_TOKEN: TOKEN })[0]!.rate).toEqual({ calls: 5, seconds: 60 });
  expect(() => purgeTargetsFromEnv({ CMS_CLOUDFLARE_ZONE: ZONE, CMS_CLOUDFLARE_TOKEN: TOKEN, CMS_CLOUDFLARE_RATE: "fast" })).toThrow(ConfigError);
  const closed = cloudflare({ zone: ZONE, token: TOKEN, api: "http://localhost:9" });
  const failure = await closed.send({ tags: ["x"] }).then(() => "sent", (error: Error) => error.message);
  expect(failure).toBe("Couldn't reach Cloudflare (no connection).");
  refusing = 1;
  const refused = await made!.send({ tags: ["x"] }).then(() => "sent", (error: Error) => error.message);
  expect(refused).toBe("Cloudflare answered 500.");
  for (const message of [failure, refused]) expect(message).not.toMatch(new RegExp(`${ZONE}|${TOKEN}`));
});

test("PURGE-2 and PURGE-3: an import sends its tags unless asked for one full purge; a redirect, a page that comes and one that moves purge their addresses", async () => {
  const config = defineConfig({ ...input, components: [...input.components, comp("Spare", {})], purge: () => target() });
  const made = await setup(config as Parameters<typeof setup>[0]);
  const queue = createPurgeQueue(made.db, config.purgeTargets(), { now });
  const { cms } = made;
  try {
    const sent = async () => {
      calls.length = 0;
      await queue.drain();
      return sentTags();
    };
    const page = { title: "Moved", path: "/purge/new", blocks: [] };
    await cms.importEntries([{ id: "imported-1", type: "landingPage", data: page, published: true }], { source: "test" });
    const imported = await sent();
    for (const name of ["imported-1", "g:landingPage", "a:/purge/new", ALL]) expect(imported).toContain(tagOf(name));
    calls.length = 0;
    await cms.importEntries([{ id: "imported-1", type: "landingPage", data: { ...page, title: "Moved again" }, published: true }], { source: "test", purge: "everything" });
    // Queued, not sent: the queue's sender sends it, as the rate allows.
    expect(calls).toHaveLength(0);
    await queue.drain();
    expect(calls.map((call) => call.body)).toEqual([{ purge_everything: true }]);

    const added = await cms.redirects.add("/purge/old", "/purge/new");
    expect(added.ok).toBe(true);
    expect(await sent()).toEqual(new Set([tagOf("a:/purge/old"), ALL]));
    await cms.redirects.edit("/purge/old", "/purge/older", "/purge/new");
    expect(await sent()).toEqual(new Set([tagOf("a:/purge/old"), tagOf("a:/purge/older"), ALL]));
    await cms.redirects.remove("/purge/older");
    expect(await sent()).toEqual(new Set([tagOf("a:/purge/older"), ALL]));

    const fresh = await cms.create("landingPage", { title: "Fresh", path: "/purge/fresh", blocks: [] });
    await cms.publish(fresh);
    expect(await sent()).toContain(tagOf("a:/purge/fresh"));
    await cms.save(fresh, { title: "Fresh", path: "/purge/moved", blocks: [] });
    await cms.publish(fresh);
    const moved = await sent();
    expect(moved).toContain(tagOf("a:/purge/fresh"));
    expect(moved).toContain(tagOf("a:/purge/moved"));

    await cms.purgeEverything();
    await queue.drain();
    expect(calls.at(-1)!.body).toEqual({ purge_everything: true });
  } finally {
    await made.raw.close();
  }
});

test("PURGE-3: the command a deploy runs sends one purge of everything, and waits for the rate when it must", async () => {
  const config = defineConfig({ ...input, purge: () => target({ calls: 1, seconds: 2 }) });
  const lines: string[] = [];
  const log = (line: string) => void lines.push(line);
  expect(await purgeCommand(ctx.db, config, [], { log })).toBe(1);
  expect(await purgeCommand(ctx.db, config, ["--everything"], { log })).toBe(0);
  expect(calls.map((call) => call.body)).toEqual([{ purge_everything: true }]);
  // Again at once: the rate's one call is spent, so it waits for the next.
  expect(await purgeCommand(ctx.db, config, ["--everything"], { log, pauseMs: 100 })).toBe(0);
  expect(calls.map((call) => call.body)).toEqual([{ purge_everything: true }, { purge_everything: true }]);
  expect(lines.slice(1)).toEqual(["Purged everything at cloudflare.", "Purged everything at cloudflare."]);

  refusing = 1;
  lines.length = 0;
  await ctx.raw.query("delete from cms_purge_targets");
  expect(await purgeCommand(ctx.db, config, ["--everything"], { log })).toBe(1);
  expect(lines).toEqual(["Purges to cloudflare have failed for 0 seconds: Cloudflare answered 500.", "Couldn't purge everything at cloudflare yet. It stays queued: the site's servers send it when it answers."]);
  expect(await purgeCommand(ctx.db, defineConfig(input), ["--everything"], { log })).toBe(0);
  expect(lines.at(-1)).toBe("Every server dropped its cached pages. No purge target is set, so nothing was sent to a CDN.");
});
