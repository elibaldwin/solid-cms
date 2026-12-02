import { defineConfig, f, page, type ComponentDef, type Op } from "@cms/core";
import type { PreviewBridge } from "@cms/solid";
import { flush } from "solid-js";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { DiscardedDraft, EditorApi, LoadedPage, SaveResult, ScheduledChange } from "../api";
import { KEYS, SHORTCUTS, actionOf, type BlockAction, type KeyPress } from "../shell/keys";
import { createSession } from "./session";

const text: ComponentDef<"Text", { body: ReturnType<typeof f.text> }, Record<string, never>, null> = { name: "Text", mode: "static", props: { body: f.text() }, slots: {}, impl: null };
const bar: ComponentDef<"Bar", { links: ReturnType<typeof f.array> }, Record<string, never>, null> = { name: "Bar", mode: "static", props: { links: f.array(f.object({ label: f.text({ required: true }) }), { default: [] }) }, slots: {}, impl: null };
const config = defineConfig({
  pages: [page("page", { route: "/*path", fields: { title: f.text({ required: true }), path: f.text({ required: true }) }, allow: [text, bar] })],
  components: [text, bar],
});

/** A call the test answers when it chooses. */
interface Pending<T> {
  args: unknown[];
  resolve(value: T): void;
  reject(error: unknown): void;
}

function fakeApi() {
  const calls = {
    saveDraft: [] as Pending<SaveResult>[],
    publishEntry: [] as Pending<SaveResult>[],
    unpublishEntry: [] as Pending<SaveResult>[],
    discardDraft: [] as Pending<DiscardedDraft | null>[],
    undoDiscard: [] as Pending<SaveResult>[],
  };
  const pending =
    <K extends keyof typeof calls>(name: K) =>
    (...args: unknown[]) =>
      new Promise((resolve, reject) => (calls[name] as Pending<unknown>[]).push({ args, resolve, reject }));
  let schedules: ScheduledChange[] = [];
  let stored: LoadedPage = { id: "p1", type: "page", published: true, draft: false, data: { title: "Home", path: "/", blocks: [{ id: "b1", type: "Text", props: { body: "" } }] }, revision: "r1", resolved: {}, fragments: {} };
  const api = {
    loadPage: async () => structuredClone(stored),
    resolveContent: async () => ({ resolved: {}, fragments: {} }),
    listFragments: async () => [],
    saveDraft: pending("saveDraft"),
    publishEntry: pending("publishEntry"),
    unpublishEntry: pending("unpublishEntry"),
    discardDraft: pending("discardDraft"),
    undoDiscard: pending("undoDiscard"),
    listScheduled: async () => structuredClone(schedules),
  } as unknown as EditorApi;
  return { api, calls, setStored: (next: Partial<LoadedPage>) => (stored = { ...stored, ...next }), setSchedules: (next: ScheduledChange[]) => (schedules = next) };
}

const bridge = { load: async () => {}, apply: () => {}, setResolved: () => {}, select: () => {} } as unknown as PreviewBridge;
const settle = async () => {
  for (let index = 0; index < 5; index++) await Promise.resolve();
  flush();
};
const title = (value: string): Op => ({ type: "setField", path: ["title"], value });

let fake: ReturnType<typeof fakeApi>;
let session: ReturnType<typeof createSession>;
beforeEach(async () => {
  vi.useFakeTimers();
  fake = fakeApi();
  session = createSession(() => ({ id: "p1", config, api: fake.api }), { viewport: { width: 1280, height: 800 }, zoom: "fit", scheme: "light", breakpoints: [] });
  await session.load(bridge);
  flush();
});

describe("SAFE-4: the editor session's save state", () => {
  test("an edit made while a save is on its way is still unsaved when the save comes back, and is saved next", async () => {
    session.dispatch(title("One"));
    const saving = session.save();
    await settle();
    expect(fake.calls.saveDraft).toHaveLength(1);
    session.dispatch(title("Two"));
    fake.calls.saveDraft[0]!.resolve({ ok: true, revision: "r2" });
    await saving;
    flush();
    expect(session.state.save).toBe("dirty");
    expect(session.unsaved()).toBe(true);
    // Leaving waits for the rest to be saved, with the revision the first save came back with.
    const leaving = session.settle();
    await settle();
    expect(fake.calls.saveDraft[1]!.args).toEqual(["p1", expect.objectContaining({ title: "Two" }), "r2"]);
    fake.calls.saveDraft[1]!.resolve({ ok: true, revision: "r3" });
    await leaving;
    flush();
    expect(session.state.save).toBe("saved");
    expect(session.unsaved()).toBe(false);
  });

  test("a conflict stays flagged after further edits, and nothing more is sent over the other save", async () => {
    session.dispatch(title("Mine"));
    const saving = session.save();
    await settle();
    fake.calls.saveDraft[0]!.resolve({ ok: false, issues: [], conflict: true });
    expect(await saving).toBe(false);
    flush();
    expect(session.state.conflict).toBe(true);
    session.dispatch(title("Mine, again"));
    flush();
    expect(session.state.conflict).toBe(true);
    expect(session.state.save).toBe("dirty");
    expect(session.unsaved()).toBe(true);
    vi.advanceTimersByTime(5000);
    await settle();
    expect(fake.calls.saveDraft).toHaveLength(1);
    // Reloading takes the other save, and clears the flag.
    await session.load();
    flush();
    expect(session.state.conflict).toBe(false);
    expect(session.state.save).toBe("clean");
  });

  test("a discard waits for an autosave already on its way, so the autosave can't bring the draft back", async () => {
    session.dispatch(title("Autosaved"));
    vi.advanceTimersByTime(2000);
    await settle();
    expect(fake.calls.saveDraft).toHaveLength(1);
    const discarding = session.discard();
    await settle();
    expect(fake.calls.discardDraft).toHaveLength(0);
    fake.calls.saveDraft[0]!.resolve({ ok: true, revision: "r2" });
    await settle();
    expect(fake.calls.discardDraft).toHaveLength(1);
    fake.calls.discardDraft[0]!.resolve(null);
    await discarding;
    flush();
    expect(session.state.doc?.fields.title).toBe("Home");
    expect(session.state.save).toBe("clean");
    vi.advanceTimersByTime(5000);
    await settle();
    expect(fake.calls.saveDraft).toHaveLength(1);
  });

  test("a network error is a failed save, said, not a save stuck on its way", async () => {
    session.dispatch(title("Offline"));
    const saving = session.save();
    await settle();
    fake.calls.saveDraft[0]!.reject(new TypeError("Failed to fetch"));
    expect(await saving).toBe(false);
    flush();
    expect(session.state.save).toBe("failed");
    expect(session.state.issues[0]?.message).toMatch(/server/i);
    expect(session.unsaved()).toBe(true);
  });

  test("a rejected publish and unpublish fail too", async () => {
    const publishing = session.publish();
    await settle();
    fake.calls.publishEntry[0]!.reject(new Error("offline"));
    expect(await publishing).toBe(false);
    const unpublishing = session.unpublish();
    await settle();
    fake.calls.unpublishEntry[0]!.reject(new Error("offline"));
    expect(await unpublishing).toBe(false);
    flush();
    expect(session.state.save).toBe("failed");
  });

  test("save then publish: the publish waits for the save and sends the revision it came back with", async () => {
    session.dispatch(title("To publish"));
    const saving = session.save();
    const publishing = session.publish();
    await settle();
    expect(fake.calls.publishEntry).toHaveLength(0);
    fake.calls.saveDraft[0]!.resolve({ ok: true, revision: "r2" });
    await settle();
    expect(fake.calls.publishEntry[0]!.args).toEqual(["p1", expect.objectContaining({ title: "To publish" }), "r2"]);
    fake.calls.publishEntry[0]!.resolve({ ok: true, revision: "r3" });
    expect(await saving).toBe(true);
    expect(await publishing).toBe(true);
    flush();
    expect(session.state.save).toBe("clean");
    expect(session.state.published).toBe(true);
    expect(session.state.draft).toBe(false);
  });

  test("a refused publish that saved the draft first hands on its revision to the next save", async () => {
    const publishing = session.publish();
    await settle();
    fake.calls.publishEntry[0]!.resolve({ ok: false, issues: [{ path: "blocks", message: "points at something that isn't published yet" }], revision: "r2" });
    expect(await publishing).toBe(false);
    session.dispatch(title("Then"));
    const saving = session.save();
    await settle();
    expect(fake.calls.saveDraft[0]!.args[2]).toBe("r2");
    fake.calls.saveDraft[0]!.resolve({ ok: true, revision: "r3" });
    await saving;
  });

  test("a reload while a publish is on its way isn't an edit: the refused publish says it failed", async () => {
    const publishing = session.publish();
    await settle();
    await session.load();
    fake.calls.publishEntry[0]!.resolve({ ok: false, issues: [{ path: "", message: "Not allowed to publish page." }] });
    expect(await publishing).toBe(false);
    flush();
    expect(session.state.save).toBe("failed");
  });

  test("an edit during a publish leaves the page with unsaved changes, and a draft, once it is published", async () => {
    const publishing = session.publish();
    await settle();
    session.dispatch(title("Later"));
    fake.calls.publishEntry[0]!.resolve({ ok: true, revision: "r2" });
    await publishing;
    flush();
    expect(session.state.save).toBe("dirty");
    expect(session.unsaved()).toBe(true);
  });

  test("keystrokes in one prop undo as one step; a pause, or another field, starts a new one", () => {
    const body = (value: string): Op => ({ type: "setProp", block: "b1", path: ["body"], value });
    session.dispatch(body("H"));
    session.dispatch(body("He"));
    session.dispatch(body("Hey"));
    flush();
    expect(session.state.undoable).toBe(1);
    vi.advanceTimersByTime(1000);
    session.dispatch(body("Hey!"));
    session.dispatch(title("Hey"));
    flush();
    expect(session.state.undoable).toBe(3);
    session.undo();
    session.undo();
    flush();
    expect(session.state.doc?.blocks[0]?.props.body).toBe("Hey");
    session.undo();
    flush();
    expect(session.state.doc?.blocks[0]?.props.body).toBe("");
  });
});

test("UNDO-2: the Undo in a discard's toast brings the draft back, and the scheduled publish that went with it", async () => {
  const published = structuredClone((await fake.api.loadPage("p1"))!.data);
  const draft = { ...published, title: "Home, rewritten" };
  const publish: ScheduledChange = { id: "s1", entry: "p1", type: "page", label: "Home", page: true, action: "publish", at: "2030-03-20T10:00:00.000Z", error: null };
  fake.setStored({ draft: true, data: draft, publishedAt: "2026-11-01T09:00:00.000Z" });
  fake.setSchedules([publish]);
  await session.load();
  flush();
  expect(session.state.schedules.map((item) => item.action)).toEqual(["publish"]);
  expect(session.state.publishedAt).toBe("2026-11-01T09:00:00.000Z");

  const discarding = session.discard();
  await settle();
  const discarded: DiscardedDraft = { version: 4, schedules: [{ action: "publish", at: publish.at }] };
  fake.setStored({ draft: false, data: published });
  fake.setSchedules([]);
  fake.calls.discardDraft[0]!.resolve(discarded);
  expect(await discarding).toEqual(discarded);
  await settle();
  expect(session.state.doc?.fields.title).toBe("Home");
  expect(session.state.schedules).toEqual([]);

  // The toast's Undo: the session asks for exactly what was discarded back, then shows it.
  const undoing = session.undoDiscard(discarded);
  await settle();
  expect(fake.calls.undoDiscard[0]!.args).toEqual(["p1", discarded]);
  fake.setStored({ draft: true, data: draft, revision: "r5" });
  fake.setSchedules([{ ...publish, id: "s2" }]);
  fake.calls.undoDiscard[0]!.resolve({ ok: true, revision: "r5" });
  expect(await undoing).toBe(true);
  await settle();
  expect(session.state.doc?.fields.title).toBe("Home, rewritten");
  expect(session.state.draft).toBe(true);
  expect(session.state.schedules.map((item) => [item.action, item.at])).toEqual([["publish", publish.at]]);
  // The next save goes from the restored draft's revision.
  session.dispatch(title("Then"));
  const saving = session.save();
  await settle();
  expect(fake.calls.saveDraft[0]!.args[2]).toBe("r5");
  fake.calls.saveDraft[0]!.resolve({ ok: true, revision: "r6" });
  await saving;
});

test("UNDO-4: a deleted block's toast undoes that deletion, and nothing else once something was done since", async () => {
  let undo: (() => boolean) | undefined;
  const watched = createSession(() => ({ id: "p1", config, api: fake.api }), { viewport: { width: 1280, height: 800 }, zoom: "fit", scheme: "light", breakpoints: [], onRemove: (given) => (undo = given) });
  await watched.load(bridge);
  flush();
  watched.select("b1");
  flush();
  watched.remove();
  flush();
  expect(watched.state.doc?.blocks).toEqual([]);
  expect(undo!()).toBe(true);
  flush();
  expect(watched.state.doc?.blocks.map((block) => block.id)).toEqual(["b1"]);

  watched.select("b1");
  flush();
  watched.remove();
  watched.dispatch(title("Edited after"));
  flush();
  expect(undo!()).toBe(false);
  flush();
  expect(watched.state.doc?.blocks).toEqual([]);
  expect(watched.state.doc?.fields.title).toBe("Edited after");
});

test("FRAG-2 and OWN-1: a fragment made here keeps drawing its blocks after a resolve that, reading published fragments, doesn't have it", async () => {
  const shown: Record<string, unknown>[] = [];
  (fake.api as unknown as Record<string, unknown>).createEntry = async () => ({ ok: true, id: "f1" });
  (bridge as unknown as Record<string, unknown>).setResolved = (_resolved: unknown, fragments: Record<string, unknown>) => shown.push(fragments);
  session.select("b1");
  await settle();
  expect(await session.createFragment("Lines")).toEqual({ ok: true, id: "f1" });
  await settle();
  // The page now holds an instance, so it is resolved again; the server's answer has no unpublished fragment.
  await vi.advanceTimersByTimeAsync(200);
  await settle();
  expect(Object.keys(session.state.fragments)).toEqual(["f1"]);
  expect(session.state.fragments.f1?.blocks).toEqual([{ id: "b1", type: "Text", props: { body: "" } }]);
  expect(shown.at(-1)).toHaveProperty("f1");
});

test("ONE-6: one registry: every key the shortcuts overlay lists does that in the session, and ⌘K and ? are left to the screen", () => {
  const presses: Record<BlockAction, KeyPress[]> = {
    undo: [{ key: "z", meta: true, shift: false }],
    redo: [
      { key: "Z", meta: true, shift: true },
      { key: "y", meta: true, shift: false },
    ],
    duplicate: [{ key: "d", meta: true, shift: false }],
    copy: [{ key: "c", meta: true, shift: false }],
    paste: [{ key: "v", meta: true, shift: false }],
    remove: [
      { key: "Backspace", meta: false, shift: false },
      { key: "Delete", meta: false, shift: false },
    ],
    deselect: [{ key: "Escape", meta: false, shift: false }],
  };
  expect(Object.keys(presses).sort()).toEqual(Object.keys(KEYS).filter((action) => action !== "palette" && action !== "help").sort());
  for (const [action, each] of Object.entries(presses)) {
    for (const press of each) {
      expect(actionOf(press)).toBe(action);
      expect(session.key(press)).toBe(true);
    }
    expect(SHORTCUTS.map((shortcut) => shortcut.does)).toContain(KEYS[action as BlockAction].does);
  }
  expect(session.key({ key: "k", meta: true, shift: false })).toBe(false);
  expect(session.key({ key: "?", meta: false, shift: true })).toBe(false);
  expect(SHORTCUTS.map((shortcut) => shortcut.keys)).toEqual(expect.arrayContaining(["⌘K", "?"]));
});

test("INLINE-1 and INLINE-2: text typed on the canvas, into a page field or a label in a block's list, is a step of the session's history each, and is saved", async () => {
  fake.setStored({ data: { title: "Home", path: "/", blocks: [{ id: "b2", type: "Bar", props: { links: [{ label: "About" }] } }] } });
  await session.load(bridge);
  flush();
  // As the preview sends it: from the canvas, so it isn't sent back there.
  session.dispatch({ type: "setField", path: ["title"], value: "Home pag" }, true);
  session.dispatch({ type: "setField", path: ["title"], value: "Home page" }, true);
  session.breakHistory();
  session.dispatch({ type: "setProp", block: "b2", path: ["links", 0, "label"], value: "About us" }, true);
  flush();
  const label = () => (session.state.doc!.blocks[0]!.props.links as { label: string }[])[0]!.label;
  expect(session.state.doc!.fields.title).toBe("Home page");
  expect(label()).toBe("About us");
  expect(session.state.undoable).toBe(2);
  session.undo();
  flush();
  expect(label()).toBe("About");
  session.undo();
  flush();
  expect(session.state.doc!.fields.title).toBe("Home");
  session.redo();
  session.redo();
  flush();
  await vi.advanceTimersByTimeAsync(2_000);
  expect(fake.calls.saveDraft).toHaveLength(1);
  expect(JSON.stringify(fake.calls.saveDraft[0]!.args)).toContain('"title":"Home page"');
  expect(JSON.stringify(fake.calls.saveDraft[0]!.args)).toContain('"label":"About us"');
});

describe("OFFER-1: a component kept out of Insert", () => {
  const retired: ComponentDef<"Retired", { body: ReturnType<typeof f.text> }, Record<string, never>, null> = { name: "Retired", mode: "static", props: { body: f.text() }, slots: {}, impl: null, offer: false };
  const elsewhere: ComponentDef<"Elsewhere", Record<string, never>, Record<string, never>, null> = { name: "Elsewhere", mode: "static", props: {}, slots: {}, impl: null, offer: ["other"] };
  const kept = defineConfig({
    pages: [
      page("page", { route: "/*path", fields: { title: f.text({ required: true }), path: f.text({ required: true }) }, allow: [text, retired, elsewhere] }),
      page("other", { route: "/other/*path", fields: { title: f.text({ required: true }), path: f.text({ required: true }) }, allow: [text, retired, elsewhere] }),
    ],
    components: [text, retired, elsewhere],
  });

  test("isn't offered to add, yet a block of it is selected, edited, moved, copied and deleted as any other", async () => {
    fake.setStored({ data: { title: "Home", path: "/", blocks: [{ id: "b1", type: "Text", props: { body: "" } }, { id: "r1", type: "Retired", props: { body: "Old" } }] } });
    const editing = createSession(() => ({ id: "p1", config: kept, api: fake.api }), { viewport: { width: 1280, height: 800 }, zoom: "fit", scheme: "light", breakpoints: [] });
    await editing.load(bridge);
    flush();
    expect(editing.addable()).toEqual(["Text"]);
    editing.select("r1");
    flush();
    expect(editing.selectedBlock()?.type).toBe("Retired");
    editing.dispatch({ type: "setProp", block: "r1", path: ["body"], value: "Still here" });
    flush();
    editing.moveBy(-1);
    flush();
    editing.duplicate();
    flush();
    editing.select("r1");
    flush();
    editing.remove();
    flush();
    const blocks = (editing.state.doc?.blocks ?? []) as { id: string; type: string; props: { body?: string } }[];
    expect(blocks.map((block) => [block.type, block.props.body])).toEqual([["Retired", "Still here"], ["Text", ""]]);
    expect(blocks[0]!.id).not.toBe("r1");
    expect(editing.state.message ?? "").toBe("");
  });
});
