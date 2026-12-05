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

const BUSY_PAGE = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Couldn\'t load this page</title></head><body><p>Couldn\'t load this page: the site is busy. Try again in a moment.</p></body></html>';

/** A page refused for the load: answered at once, to be asked again shortly, and kept by no cache or CDN. */
export const busyResponse = (settings: AdmissionSettings) =>
  new Response(BUSY_PAGE, {
    status: 503,
    headers: { "content-type": "text/html; charset=utf-8", "retry-after": String(Math.max(1, Math.ceil(settings.waitMs / 1000))), "cache-control": NO_STORE, "cdn-cache-control": "no-store", "x-cms-cache": "bypass" },
  });

/** ADMIT-3's two checks: cheap, and never a question for the database. Undefined for any other address. */
export function healthResponse(path: string, state: { ready: boolean; admission: Admission | undefined }): Response | undefined {
  if (path !== LIVE_PATH && path !== READY_PATH) return undefined;
  const { admission } = state;
  const counts = admission ? { drawing: admission.drawing, waiting: admission.waiting, limit: admission.settings.limit, queue: admission.settings.queue } : {};
  const reason = path === LIVE_PATH ? undefined : !state.ready ? "starting" : admission?.full ? "full" : undefined;
  return new Response(JSON.stringify({ ok: reason === undefined, ...(reason ? { reason } : {}), ...counts }), {
    status: reason ? 503 : 200,
    headers: { "content-type": "application/json", "cache-control": NO_STORE, "cdn-cache-control": "no-store" },
  });
}
