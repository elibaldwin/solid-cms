import { NO_STORE } from "@cms/core/server";

// ADMIT-1 to ADMIT-3: a process draws only so many pages at once, keeps a short queue for more, and refuses the rest at
// once with a 503 a CDN won't keep, so what it holds and what needs no drawing are answered at their usual speed.

/** How many pages a process draws at once, how many more may wait for a turn, and for how long. */
export interface AdmissionSettings {
  limit: number;
  queue: number;
  waitMs: number;
}

/** The defaults, from M87's calibration on M86's replay (DECISIONS 0235). */
export const DEFAULT_ADMISSION: AdmissionSettings = { limit: 4, queue: 16, waitMs: 500 };

/** The checks a platform asks: alive while the process runs, ready when it can take a page. */
export const LIVE_PATH = "/_cms/live";
export const READY_PATH = "/_cms/ready";

const whole = (name: string, value: string | undefined, least: number): number | undefined => {
  if (value === undefined || value === "") return undefined;
  const number = Number(value);
  if (!Number.isInteger(number) || number < least) throw new Error(`${name} must be a whole number of at least ${least}, not "${value}".`);
  return number;
};

/**
 * The settings in force: the environment's (CMS_DRAW_LIMIT, CMS_DRAW_QUEUE, CMS_DRAW_WAIT_MS) over the site's over the
 * defaults. A limit of 0 turns it off. A dev server has none unless one is set: its first draw of a page waits on
 * Vite's compiling, and it has one reader.
 */
export function admissionSettings(site: Partial<AdmissionSettings> | undefined, env: Readonly<Record<string, string | undefined>> = process.env, dev = false): AdmissionSettings | undefined {
  const limit = whole("CMS_DRAW_LIMIT", env.CMS_DRAW_LIMIT, 0) ?? site?.limit;
  const queue = whole("CMS_DRAW_QUEUE", env.CMS_DRAW_QUEUE, 0) ?? site?.queue;
  const waitMs = whole("CMS_DRAW_WAIT_MS", env.CMS_DRAW_WAIT_MS, 0) ?? site?.waitMs;
  if (limit === 0) return undefined;
  if (dev && limit === undefined && queue === undefined && waitMs === undefined) return undefined;
  return { limit: limit ?? DEFAULT_ADMISSION.limit, queue: queue ?? DEFAULT_ADMISSION.queue, waitMs: waitMs ?? DEFAULT_ADMISSION.waitMs };
}

export interface Admission {
  readonly settings: AdmissionSettings;
  /** Resolves true when the page may be drawn (then `leave` once it is), false when it is refused. */
  enter(signal?: AbortSignal): Promise<boolean>;
  leave(): void;
  readonly drawing: number;
  readonly waiting: number;
  /** Every turn is taken and the queue is full: the next page is refused. */
  readonly full: boolean;
}

export function createAdmission(settings: AdmissionSettings): Admission {
  let drawing = 0;
  const waiting: { admit(): void }[] = [];
  return {
    settings,
    get drawing() {
      return drawing;
    },
    get waiting() {
      return waiting.length;
    },
    get full() {
      return drawing >= settings.limit && waiting.length >= settings.queue;
    },
    enter(signal) {
      if (drawing < settings.limit) {
        drawing++;
        return Promise.resolve(true);
      }
      if (waiting.length >= settings.queue || signal?.aborted) return Promise.resolve(false);
      return new Promise<boolean>((resolve) => {
        let settled = false;
        const done = (admitted: boolean) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          signal?.removeEventListener("abort", gone);
          const at = waiting.indexOf(waiter);
          if (at >= 0) waiting.splice(at, 1);
          if (admitted) drawing++;
          resolve(admitted);
        };
        const waiter = { admit: () => done(true) };
        const gone = () => done(false);
        const timer = setTimeout(gone, settings.waitMs);
        signal?.addEventListener("abort", gone, { once: true });
        waiting.push(waiter);
      });
    },
    leave() {
      drawing = Math.max(0, drawing - 1);
      waiting[0]?.admit();
    },
  };
}

const page = (text: string) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Couldn't load this page</title></head><body><p>${text}</p></body></html>`;

/**
 * A page this process won't draw now: answered at once, to be asked again in `seconds`, and kept by no cache or CDN.
 * Busy is the load (ADMIT-1) or a process stopping (SHIP-2); otherwise the site can't draw yet (SHIP-4).
 */
export const unavailableResponse = (seconds: number, busy = true) =>
  new Response(page(busy ? "Couldn't load this page: the site is busy. Try again in a moment." : "Couldn't load this page. Try again in a moment."), {
    status: 503,
    headers: { "content-type": "text/html; charset=utf-8", "retry-after": String(Math.max(1, Math.ceil(seconds))), "cache-control": NO_STORE, "cdn-cache-control": "no-store", "x-cms-cache": "bypass" },
  });

/** A page refused for the load. */
export const busyResponse = (settings: AdmissionSettings) => unavailableResponse(settings.waitMs / 1000);

/** How a process stops on SIGTERM (SHIP-2): a grace still answering everything, then up to a bound for the pages in hand. */
export interface StopSettings {
  graceMs: number;
  drainMs: number;
}

/** The defaults: 10 s for a load balancer to see the failed check, then 10 s for the pages in hand (DECISIONS 0236). */
export const DEFAULT_STOP: StopSettings = { graceMs: 10_000, drainMs: 10_000 };

/** The environment's (CMS_STOP_GRACE_MS, CMS_STOP_DRAIN_MS) over the defaults. A dev server stops as Vite does. */
export function stopSettings(env: Readonly<Record<string, string | undefined>> = process.env, dev = false): StopSettings | undefined {
  if (dev) return undefined;
  return { graceMs: whole("CMS_STOP_GRACE_MS", env.CMS_STOP_GRACE_MS, 0) ?? DEFAULT_STOP.graceMs, drainMs: whole("CMS_STOP_DRAIN_MS", env.CMS_STOP_DRAIN_MS, 0) ?? DEFAULT_STOP.drainMs };
}

/** Why a process isn't ready: still starting, its database behind the build, failed to start, or stopping. */
export type NotReady = { reason: "starting" | "failed" | "stopping" } | { reason: "behind"; pending: string[] };

/** ADMIT-3's two checks: cheap, and never a question for the database. Undefined for any other address. */
export function healthResponse(path: string, state: { notReady: NotReady | undefined; admission: Admission | undefined }): Response | undefined {
  if (path !== LIVE_PATH && path !== READY_PATH) return undefined;
  const { admission } = state;
  const counts = admission ? { drawing: admission.drawing, waiting: admission.waiting, limit: admission.settings.limit, queue: admission.settings.queue } : {};
  const why = path === LIVE_PATH ? undefined : (state.notReady ?? (admission?.full ? { reason: "full" } : undefined));
  const reason = why?.reason;
  return new Response(JSON.stringify({ ok: reason === undefined, ...why, ...counts }), {
    status: reason ? 503 : 200,
    headers: { "content-type": "application/json", "cache-control": NO_STORE, "cdn-cache-control": "no-store" },
  });
}
