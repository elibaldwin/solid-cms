import { expect, test } from "vitest";
import { admissionSettings, busyResponse, createAdmission, DEFAULT_ADMISSION, healthResponse, LIVE_PATH, READY_PATH } from "./admit";

test("ADMIT-1: the environment's bounds win over the site's, which win over the defaults; a limit of 0 turns it off, and a dev server has none unless asked", () => {
  expect(admissionSettings(undefined, {})).toEqual(DEFAULT_ADMISSION);
  expect(admissionSettings({ limit: 3, waitMs: 400 }, {})).toEqual({ ...DEFAULT_ADMISSION, limit: 3, waitMs: 400 });
  expect(admissionSettings({ limit: 3, waitMs: 400 }, { CMS_DRAW_LIMIT: "5", CMS_DRAW_QUEUE: "0" })).toEqual({ limit: 5, queue: 0, waitMs: 400 });
  expect(admissionSettings({ limit: 3 }, { CMS_DRAW_LIMIT: "0" })).toBeUndefined();
  expect(admissionSettings(undefined, {}, true)).toBeUndefined();
  expect(admissionSettings(undefined, { CMS_DRAW_WAIT_MS: "200" }, true)).toEqual({ ...DEFAULT_ADMISSION, waitMs: 200 });
  expect(() => admissionSettings(undefined, { CMS_DRAW_QUEUE: "many" })).toThrow("CMS_DRAW_QUEUE must be a whole number");
});

test("ADMIT-1: pages past the limit wait in a queue bounded in length and in time, and are refused at once past either", async () => {
  const gate = createAdmission({ limit: 2, queue: 1, waitMs: 60 });
  expect(await gate.enter()).toBe(true);
  expect(await gate.enter()).toBe(true);
  const third = gate.enter();
  expect(gate.full).toBe(true);
  const at = performance.now();
  expect(await gate.enter()).toBe(false);
  expect(performance.now() - at).toBeLessThan(10);
  gate.leave();
  expect(await third).toBe(true);
  expect(gate.drawing).toBe(2);
  const waited = performance.now();
  expect(await gate.enter()).toBe(false);
  expect(performance.now() - waited).toBeGreaterThanOrEqual(55);
  expect(gate.waiting).toBe(0);
  // A reader who leaves gives up their place.
  const gone = new AbortController();
  const leaving = gate.enter(gone.signal);
  gone.abort();
  expect(await leaving).toBe(false);
  gate.leave();
  gate.leave();
  expect(gate.drawing).toBe(0);
});

test("ADMIT-1, ADMIT-3: a refusal says when to ask again and is kept by no cache; the checks say alive, and ready only once started and while the queue isn't full", async () => {
  const busy = busyResponse({ limit: 1, queue: 0, waitMs: 1500 });
  expect(busy.status).toBe(503);
  expect(Object.fromEntries(busy.headers)).toMatchObject({ "retry-after": "2", "cache-control": "no-store", "cdn-cache-control": "no-store" });
  expect(await busy.text()).toContain("Couldn't load this page");
  const gate = createAdmission({ limit: 1, queue: 0, waitMs: 100 });
  expect(healthResponse("/about", { notReady: undefined, admission: gate })).toBeUndefined();
  expect(healthResponse(LIVE_PATH, { notReady: { reason: "starting" }, admission: gate })!.status).toBe(200);
  expect(await healthResponse(READY_PATH, { notReady: { reason: "starting" }, admission: gate })!.json()).toMatchObject({ ok: false, reason: "starting" });
  expect(healthResponse(READY_PATH, { notReady: undefined, admission: gate })!.status).toBe(200);
  await gate.enter();
  const full = healthResponse(READY_PATH, { notReady: undefined, admission: gate })!;
  expect(full.status).toBe(503);
  expect(await full.json()).toMatchObject({ ok: false, reason: "full", drawing: 1, waiting: 0 });
  expect(healthResponse(LIVE_PATH, { notReady: undefined, admission: gate })!.status).toBe(200);
});
