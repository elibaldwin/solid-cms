import type { Db, Queryable } from "../db/types";
import { ConfigError } from "../schema/config";
import { seconds, type Duration } from "../schema/lifetimes";
import { PURGE_TARGETS, PURGES } from "../schema/names";

/** The tag of a page too large for its headers' budget, which every purge of tags purges too (CACHE-2). */
export const ALL = "all";
/** What a queue row holds for "purge everything". */
const EVERYTHING = "*";

/** A header a CDN reads a page's tags from, and what separates them in it. */
export interface TagHeader {
  readonly name: string;
  readonly separator: string;
}

export type Purge = { readonly tags: readonly string[] } | { readonly everything: true };

/**
 * Where purges go (PURGE-1): one CDN, or a webhook. It says how its CDN reads a page's tags, how many a page may carry,
 * how many one call may carry and how often it may call, and it sends a set of tags, or everything.
 */
export interface PurgeTarget {
  /** Names it in the queue and in what is reported: unique among a site's targets. */
  readonly name: string;
  readonly headers: readonly TagHeader[];
  /** One page's tags at most: bytes of the header, how many tags, how long one tag. A page over it is tagged `all`. */
  readonly budget: { readonly bytes: number; readonly tags?: number; readonly tagLength?: number };
  /** Tags one call may carry. */
  readonly batch: number;
  /** Calls at most, in so many seconds. */
  readonly rate: { readonly calls: number; readonly seconds: number };
  /** Throws a PurgeError when the CDN refuses or doesn't answer. Its message never holds a token, a zone or an address. */
  send(purge: Purge): Promise<void>;
}

export class PurgeError extends Error {}

/** The length of every tag but `all`. */
export const TAG_LENGTH = 10;

/**
 * The tag a page carries for a name it depends on ("prod-1", "prod-1~3k9x", "l:2b1q:shoes", "a:/about"): short, of a
 * fixed length and in lower case, whatever the name (PURGE-1). 51 bits of two hashes, in base 36.
 */
export function tagOf(name: string): string {
  if (name === ALL) return ALL;
  let a = 0x811c9dc5;
  let b = 0x9747b28c;
  for (let index = 0; index < name.length; index++) {
    const code = name.charCodeAt(index);
    a = Math.imul(a ^ code, 0x01000193);
    b = Math.imul(b ^ code, 0x5bd1e995);
    b ^= b >>> 15;
  }
  return ((a >>> 7) * 2 ** 26 + (b >>> 6)).toString(36).padStart(TAG_LENGTH, "0");
}

/** With no target set, a page carries both headers CACHE-2 names, within 16 KB. */
const DEFAULT: Pick<PurgeTarget, "headers" | "budget"> = { headers: [{ name: "Cache-Tag", separator: "," }, { name: "Surrogate-Key", separator: " " }], budget: { bytes: 16_000 } };

/** A page's tag headers, for each target set: its tags, or `all` where they are over that target's budget. */
export function tagHeaders(names: readonly string[], targets: readonly Pick<PurgeTarget, "headers" | "budget">[]): Record<string, string> {
  const tags = [...new Set(names.map(tagOf))].sort();
  const out: Record<string, string> = {};
  for (const { headers, budget } of targets.length > 0 ? targets : [DEFAULT]) {
    const over = (budget.tags !== undefined && tags.length > budget.tags) || (budget.tagLength !== undefined && tags.some((tag) => tag.length > budget.tagLength!));
    for (const header of headers) {
      const joined = tags.join(header.separator);
      const value = over || joined.length > budget.bytes ? ALL : joined;
      // Two targets reading one header: the stricter one's.
      out[header.name] = out[header.name] === ALL ? ALL : value;
    }
  }
  return out;
}

/** In development, what each tag of a page stands for: "name=tag", comma-separated. */
export const explainTags = (names: readonly string[]) => [...new Set(names)].sort().map((name) => `${name}=${tagOf(name)}`).join(",");

const post = async (send: typeof fetch, url: string, headers: Record<string, string>, body: unknown, who: string) => {
  let response: Response;
  try {
    response = await send(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  } catch (error) {
    throw new PurgeError(`Couldn't reach ${who} (${error instanceof Error && error.name === "TimeoutError" ? "no answer in 15 seconds" : "no connection"}).`);
  }
  if (!response.ok) throw new PurgeError(`${who} answered ${response.status}.`);
  return response;
};

/**
 * Cloudflare: `Cache-Tag`, comma-separated, 16 KB a page; 100 tags a call. Its rate goes by plan, from 5 calls a
 * minute to 50 a second: 5 a minute unless set. `api` is for a stand-in: tests never call Cloudflare.
 */
export function cloudflare(options: { zone: string; token: string; rate?: PurgeTarget["rate"]; api?: string; send?: typeof fetch }): PurgeTarget {
  const url = `${options.api ?? "https://api.cloudflare.com"}/client/v4/zones/${encodeURIComponent(options.zone)}/purge_cache`;
  return {
    name: "cloudflare",
    headers: [{ name: "Cache-Tag", separator: "," }],
    budget: { bytes: 16 * 1024, tagLength: 1024 },
    batch: 100,
    rate: options.rate ?? { calls: 5, seconds: 60 },
    async send(purge) {
      const body = "everything" in purge ? { purge_everything: true } : { tags: purge.tags };
      const response = await post(options.send ?? fetch, url, { authorization: `Bearer ${options.token}` }, body, "Cloudflare");
      const answer = (await response.json().catch(() => null)) as { success?: boolean; errors?: { code?: number }[] } | null;
      if (!answer?.success) throw new PurgeError(`Cloudflare refused the purge${answer?.errors?.length ? ` (${answer.errors.map((each) => each.code).join(", ")})` : ""}.`);
    },
  };
}

/**
 * A webhook (CACHE-3), for a CDN this has no adapter for: posts `{ "tags": [...] }` or `{ "everything": true }`. A page
 * carries both headers CACHE-2 names, within 16 KB.
 */
export function webhook(url: string, options: { name?: string; batch?: number; rate?: PurgeTarget["rate"]; send?: typeof fetch } = {}): PurgeTarget {
  return {
    name: options.name ?? "webhook",
    ...DEFAULT,
    batch: options.batch ?? 1000,
    rate: options.rate ?? { calls: 10, seconds: 1 },
    async send(purge) {
      await post(options.send ?? fetch, url, {}, purge, "The purge webhook");
    },
  };
}

/** "5/1m", "50/1s": calls in so long. */
function parseRate(text: string, where: string): PurgeTarget["rate"] {
  const match = /^(\d+)\/(.+)$/.exec(text.trim());
  if (!match || Number(match[1]) < 1) throw new ConfigError(`${where} is "${text}": give calls in so long, like "5/1m" or "50/1s".`);
  const per = seconds(match[2] as Duration, where);
  if (per <= 0) throw new ConfigError(`${where} is "${text}": give calls in so long, like "5/1m" or "50/1s".`);
  return { calls: Number(match[1]), seconds: per };
}

/**
 * The targets the environment names: Cloudflare with CMS_CLOUDFLARE_ZONE and CMS_CLOUDFLARE_TOKEN (CMS_CLOUDFLARE_RATE,
 * "5/1m" unless set), a webhook with CMS_PURGE_WEBHOOK. None when none is set: nothing is sent.
 */
export function purgeTargetsFromEnv(env: Readonly<Record<string, string | undefined>> = process.env): PurgeTarget[] {
  const targets: PurgeTarget[] = [];
  const zone = env.CMS_CLOUDFLARE_ZONE;
  const token = env.CMS_CLOUDFLARE_TOKEN;
  if (zone || token) {
    if (!zone || !token) throw new ConfigError("Set both CMS_CLOUDFLARE_ZONE and CMS_CLOUDFLARE_TOKEN to purge Cloudflare's cache, or neither.");
    targets.push(cloudflare({ zone, token, ...(env.CMS_CLOUDFLARE_RATE ? { rate: parseRate(env.CMS_CLOUDFLARE_RATE, "CMS_CLOUDFLARE_RATE") } : {}), ...(env.CMS_CLOUDFLARE_API ? { api: env.CMS_CLOUDFLARE_API } : {}) }));
  }
  if (env.CMS_PURGE_WEBHOOK) targets.push(webhook(env.CMS_PURGE_WEBHOOK));
  return targets;
}

/** Tags waiting to go to a site's targets, kept in the database (PURGE-2). */
export interface PurgeQueue {
  readonly targets: readonly PurgeTarget[];
  /** Queues names to purge at every target. A name already waiting is merged with it. */
  add(names: readonly string[]): Promise<void>;
  /** Queues one "purge everything" at every target; what is waiting goes with it. */
  addEverything(): Promise<void>;
  /** Sends what is waiting, in batches, as fast as each target's rate allows, and no faster. Resolves the calls made. */
  drain(): Promise<number>;
  /** Drains every so often until stopped. */
  start(everyMs?: number): () => void;
  /** How many names wait for each target. */
  waiting(): Promise<Record<string, number>>;
  /** The targets a "purge everything" still waits for. */
  everythingWaits(): Promise<string[]>;
}

export interface PurgeQueueOptions {
  now?: () => number;
  /** Told once when a target's calls have failed for `reportAfterMs` (10 minutes unless set). */
  report?: (message: string) => void;
  reportAfterMs?: number;
  /** A claim older than this is taken to be of a process that stopped mid-call: its tags are sent again. */
  staleClaimMs?: number;
}

/** A failed call is tried again 5 s later, then 10 s, 20 s and so on, at most 10 minutes apart. */
export const retryAfterMs = (failures: number) => Math.min(5_000 * 2 ** Math.max(0, failures - 1), 600_000);

const iso = (ms: number) => new Date(ms).toISOString();
const minutes = (ms: number) => (ms < 120_000 ? `${Math.round(ms / 1000)} seconds` : `${Math.round(ms / 60_000)} minutes`);

export function createPurgeQueue(db: Db, targets: readonly PurgeTarget[], options: PurgeQueueOptions = {}): PurgeQueue {
  const now = options.now ?? Date.now;
  const report = options.report ?? ((message: string) => console.error(message));
  const reportAfter = options.reportAfterMs ?? 600_000;
  const stale = options.staleClaimMs ?? 300_000;
  const names = targets.map((target) => target.name);

  async function queue(tags: readonly string[]) {
    if (targets.length === 0 || tags.length === 0) return;
    // A tag claimed by a call under way is queued again: that call may have gone before the change.
    await db.query(
      `insert into ${PURGES} (target, tag, queued_at) select t, n, $3::timestamptz from unnest($1::text[]) t cross join unnest($2::text[]) n
       on conflict (target, tag) do update set queued_at = excluded.queued_at, claim = null, claimed_at = null`,
      [names, [...new Set(tags)], iso(now())],
    );
  }

  /** Takes one call's worth of a target's tags, if its rate and its retries allow one now. */
  async function claim(target: PurgeTarget): Promise<{ claim: string; tags: string[]; everything: boolean } | undefined> {
    return db.transaction(async (tx: Queryable) => {
      const at = now();
      await tx.query(`insert into ${PURGE_TARGETS} (target, tokens, refilled_at) values ($1, $2, $3::timestamptz) on conflict (target) do nothing`, [target.name, target.rate.calls, iso(at)]);
      const state = (await tx.query<{ tokens: number; refilled: string; next: string | null }>(`select tokens, refilled_at::text as refilled, next_at::text as next from ${PURGE_TARGETS} where target = $1 for update`, [target.name])).rows[0]!;
      if (state.next !== null && Date.parse(state.next) > at) return undefined;
      const tokens = Math.min(target.rate.calls, state.tokens + (Math.max(0, at - Date.parse(state.refilled)) / 1000) * (target.rate.calls / target.rate.seconds));
      const keep = (left: number) => tx.query(`update ${PURGE_TARGETS} set tokens = $2, refilled_at = $3::timestamptz where target = $1`, [target.name, left, iso(at)]);
      if (tokens < 1) {
        await keep(tokens);
        return undefined;
      }
      const free = `target = $1 and (claim is null or claimed_at < $2::timestamptz)`;
      const params = [target.name, iso(at - stale)];
      const everything = (await tx.query(`select 1 from ${PURGES} where ${free} and tag = '${EVERYTHING}'`, params)).rows.length > 0;
      const id = crypto.randomUUID();
      // Everything takes all that waits with it; tags go a batch at a time, the oldest first, with room for `all`.
      const { rows } = await tx.query<{ tag: string }>(
        `update ${PURGES} set claim = $3, claimed_at = $4::timestamptz where (target, tag) in (
           select target, tag from ${PURGES} where ${free} order by queued_at, tag ${everything ? "" : `limit ${Math.max(1, target.batch - 1)}`} for update skip locked
         ) returning tag`,
        [...params, id, iso(at)],
      );
      await keep(rows.length > 0 ? tokens - 1 : tokens);
      return rows.length > 0 ? { claim: id, tags: rows.map((row) => row.tag), everything } : undefined;
    });
  }

  async function sent(target: PurgeTarget, id: string) {
    await db.query(`delete from ${PURGES} where target = $1 and claim = $2`, [target.name, id]);
    await db.query(`update ${PURGE_TARGETS} set failures = 0, next_at = null, failing_since = null, reported = false where target = $1`, [target.name]);
  }

  async function failed(target: PurgeTarget, id: string, error: unknown) {
    const at = now();
    await db.query(`update ${PURGES} set claim = null, claimed_at = null where target = $1 and claim = $2`, [target.name, id]);
    const { rows } = await db.query<{ failures: number; since: string; reported: boolean }>(
      `update ${PURGE_TARGETS} set failures = failures + 1, failing_since = coalesce(failing_since, $2::timestamptz) where target = $1 returning failures, failing_since::text as since, reported`,
      [target.name, iso(at)],
    );
    const state = rows[0]!;
    await db.query(`update ${PURGE_TARGETS} set next_at = $2::timestamptz where target = $1`, [target.name, iso(at + retryAfterMs(state.failures))]);
    const lasted = at - Date.parse(state.since);
    if (state.reported || lasted < reportAfter) return;
    await db.query(`update ${PURGE_TARGETS} set reported = true where target = $1`, [target.name]);
    const waiting = (await db.query<{ count: number }>(`select count(*)::int as count from ${PURGES} where target = $1`, [target.name])).rows[0]!.count;
    const reason = error instanceof PurgeError ? error.message : "It failed.";
    report(`Purges to ${target.name} have failed for ${minutes(lasted)}: ${reason} ${waiting} ${waiting === 1 ? "tag waits" : "tags wait"}, and ${waiting === 1 ? "goes" : "go"} once it answers.`);
  }

  async function drain(): Promise<number> {
    let calls = 0;
    for (const target of targets) {
      for (;;) {
        const taken = await claim(target);
        if (!taken) break;
        try {
          await target.send(taken.everything ? { everything: true } : { tags: [...new Set([...taken.tags.map(tagOf), ALL])] });
        } catch (error) {
          calls++;
          await failed(target, taken.claim, error);
          break;
        }
        calls++;
        await sent(target, taken.claim);
      }
    }
    return calls;
  }

  return {
    targets,
    add: queue,
    addEverything: () => queue([EVERYTHING]),
    drain,
    start(everyMs = 1000) {
      let running = false;
      const timer = setInterval(() => {
        if (running) return;
        running = true;
        drain()
          .catch((error: unknown) => report(`Couldn't send purges: ${error instanceof Error ? error.message : String(error)}`))
          .finally(() => (running = false));
      }, everyMs);
      (timer as { unref?: () => void }).unref?.();
      return () => clearInterval(timer);
    },
    async waiting() {
      if (targets.length === 0) return {};
      const { rows } = await db.query<{ target: string; count: number }>(`select target, count(*)::int as count from ${PURGES} where target = any($1::text[]) group by target`, [names]);
      return Object.fromEntries(names.map((name) => [name, rows.find((row) => row.target === name)?.count ?? 0]));
    },
    async everythingWaits() {
      if (targets.length === 0) return [];
      const { rows } = await db.query<{ target: string }>(`select target from ${PURGES} where target = any($1::text[]) and tag = '${EVERYTHING}' order by target`, [names]);
      return rows.map((row) => row.target);
    },
  };
}
