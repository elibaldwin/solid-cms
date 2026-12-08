import { createDatabase, createPostgresDb, dropDatabase } from "@cms/core/postgres";
import { request as http, type APIRequestContext } from "@playwright/test";
import { attempt, e2eDatabase, expect, test } from "@cms/e2e";
import { spawn } from "node:child_process";
import { port, serve, timed, until } from "./servers";

// SHIP-2 to SHIP-4, on production servers of the reference app started here. Slow pages are the Slow block's, which
// waits before its page is drawn.
const database = e2eDatabase("reference", "prod");

type Request = APIRequestContext;
const caller = (request: Request, origin = "") => async (name: string, ...args: unknown[]) =>
  ((await (await request.post(`${origin}/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } })).json()) as { value: { id?: string; ok?: boolean; versions?: { kind: string }[]; revision?: string; data?: Record<string, unknown> } & unknown[] }).value;

async function slowPage(request: Request, run: string, ms: number) {
  const call = caller(request);
  const path = `/slow-${run}`;
  const made = await call("createEntry", "landingPage", { title: `Slow ${run}`, path, blocks: [{ id: "slow", type: "Slow", props: { ms } }] });
  await call("publishEntries", [made.id]);
  return path;
}

const cms = (args: string[], env: Record<string, string>) =>
  new Promise<number | null>((done) => spawn("bunx", ["cms", ...args], { env: { ...process.env, ...env }, stdio: "ignore" }).once("exit", (code) => done(code)));

test("SHIP-2: on SIGTERM a process isn't ready at once, answers through its grace, then draws no new page, finishes those in hand and exits", async ({ page }, testInfo) => {
  const slow = await slowPage(page.request, `${Date.now().toString(36)}${attempt(testInfo)}`, 2000);
  const server = await serve(port(4134), { DATABASE_URL: database, CMS_STOP_GRACE_MS: "1000", CMS_STOP_DRAIN_MS: "8000" });
  try {
    const { origin } = server;
    await until(async () => (await fetch(`${origin}/_cms/ready`)).ok);
    expect((await timed(`${origin}/about`)).status).toBe(200);
    const inHand = [timed(`${origin}${slow}`), timed(`${origin}${slow}?a=1`)];
    await until(async () => (await (await fetch(`${origin}/_cms/live`)).json()).drawing === 2);

    const at = Date.now();
    server.process.kill("SIGTERM");
    await until(async () => (await fetch(`${origin}/_cms/ready`)).status === 503);
    expect(await (await fetch(`${origin}/_cms/ready`)).json()).toMatchObject({ ok: false, reason: "stopping" });
    // The grace: still answered, a new page drawn too.
    const inGrace = timed(`${origin}${slow}?b=1`);
    expect((await timed(`${origin}/about`)).status).toBe(200);
    expect((await timed(`${origin}/_cms/live`)).status).toBe(200);
    // After it, a new page is refused at once.
    await new Promise((done) => setTimeout(done, Math.max(0, at + 1300 - Date.now())));
    const refused = await timed(`${origin}${slow}?c=1`);
    expect(refused.status).toBe(503);
    expect(refused.ms).toBeLessThan(300);
    expect(refused.headers).toMatchObject({ "retry-after": "1", "cache-control": "no-store", "cdn-cache-control": "no-store" });

    for (const each of await Promise.all([...inHand, inGrace])) expect(each.status).toBe(200);
    expect(await server.exited).toBe(0);
    expect(Date.now() - at).toBeLessThan(5000);
  } finally {
    await server.stop();
  }
});

test("SHIP-2: a page still in hand at the bound doesn't keep the process", async ({ page }, testInfo) => {
  const slow = await slowPage(page.request, `${Date.now().toString(36)}${attempt(testInfo)}`, 4000);
  const server = await serve(port(4135), { DATABASE_URL: database, CMS_STOP_GRACE_MS: "0", CMS_STOP_DRAIN_MS: "500" });
  try {
    const { origin } = server;
    const inHand = fetch(`${origin}${slow}`).then((response) => response.status, () => "cut off");
    await until(async () => (await (await fetch(`${origin}/_cms/live`)).json()).drawing === 1);
    const at = Date.now();
    server.process.kill("SIGTERM");
    expect(await server.exited).toBe(1);
    expect(Date.now() - at).toBeLessThan(2500);
    expect(await inHand).toBe("cut off");
  } finally {
    await server.stop();
  }
});

test("SHIP-3: two processes on one database: a publish in one clears the page the other holds, and a scheduled publish is done once", async ({ page }, testInfo) => {
  const run = `${Date.now().toString(36)}${attempt(testInfo)}`;
  const env = { DATABASE_URL: database, CMS_SCHEDULER_MS: "200" };
  const [one, two] = await Promise.all([serve(port(4136), env), serve(port(4137), env)]);
  try {
    const call = caller(page.request);
    const path = `/side-${run}`;
    const made = await call("createEntry", "landingPage", { title: `Before ${run}`, path, blocks: [] });
    await call("publishEntries", [made.id]);
    expect((await timed(`${two.origin}${path}`)).body).toContain(`Before ${run}`);
    expect((await timed(`${two.origin}${path}`)).headers["x-cms-cache"]).toBe("hit");
    // Published through the first: the second draws the change.
    // Each process signs its own sessions here, so the editor signs in to the first.
    const editor = await http.newContext({ baseURL: one.origin });
    await editor.post("/admin/login", { form: { username: "admin", password: "admin" }, maxRedirects: 0 });
    const loaded = await caller(editor)("loadEntry", made.id);
    expect(await caller(editor)("publishEntry", made.id, { ...loaded.data, title: `After ${run}` }, loaded.revision)).toMatchObject({ ok: true });
    await editor.dispose();
    await until(async () => (await timed(`${two.origin}${path}`)).body.includes(`After ${run}`), 5000);

    // Both run their schedulers every 200 ms; the change is done by one of them, once.
    const later = await call("createEntry", "landingPage", { title: `Scheduled ${run}`, path: `/scheduled-${run}`, blocks: [] });
    expect(await call("scheduleChange", later.id, "publish", new Date(Date.now() + 1500).toISOString())).toMatchObject({ ok: true });
    await until(async () => (await call("listScheduled", later.id)).length === 0, 10_000);
    await new Promise((done) => setTimeout(done, 1000));
    const versions = (await call("loadEntry", later.id)).versions ?? [];
    expect(versions.filter((version) => version.kind === "published")).toHaveLength(1);
    expect((await timed(`${one.origin}/scheduled-${run}`)).status).toBe(200);
  } finally {
    await Promise.all([one.stop(), two.stop()]);
  }
});

test("SHIP-4: a server never migrates its database; on one behind its build it isn't ready, says why and draws nothing, until \"cms migrate\" has run", async ({ page: _page }, testInfo) => {
  const behind = `${database}_behind${attempt(testInfo)}`;
  await dropDatabase(behind);
  await createDatabase(behind);
  const server = await serve(port(4138), { DATABASE_URL: behind, CMS_MIGRATIONS_RECHECK_MS: "200" });
  try {
    const { origin } = server;
    await until(async () => (await (await fetch(`${origin}/_cms/ready`)).json()).reason === "behind");
    const ready = await timed(`${origin}/_cms/ready`);
    expect(ready.status).toBe(503);
    expect(JSON.parse(ready.body).pending).toContain("0001_init");
    const refused = await timed(`${origin}/about`);
    expect(refused.status).toBe(503);
    expect(refused.body).toContain("Couldn't load this page");
    expect(refused.headers["cache-control"]).toBe("no-store");
    const db = await createPostgresDb(behind);
    try {
      expect((await db.query<{ table: string | null }>("select to_regclass('cms_entries')::text as table")).rows[0]!.table).toBeNull();
    } finally {
      await db.close();
    }

    // The deploy's step: a migrate that fails says so by its exit code; one that works lets the waiting server start.
    expect(await cms(["migrate"], { DATABASE_URL: `${behind}_missing` })).not.toBe(0);
    expect(await cms(["migrate"], { DATABASE_URL: behind })).toBe(0);
    await until(async () => (await fetch(`${origin}/_cms/ready`)).ok, 10_000);
    expect((await timed(`${origin}/about`)).status).not.toBe(503);
  } finally {
    await server.stop();
    await dropDatabase(behind);
  }
});
