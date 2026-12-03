import type { Db, Queryable } from "../db/types";
import type { CmsConfig } from "../schema/config";
import type { CodePageDef } from "../schema/code-pages";
import { REDIRECTS, quote, tableName } from "../schema/names";
import { hasEveryWord, likeWord, searchWords } from "../schema/words";

/** Who or what made a redirect: a person in the editor, a file of them (`cms redirects import`), or a page that moved. */
export type RedirectMaker = "person" | "import" | "move";

/** An address that sends visitors elsewhere (REDIR-1): to a page, which it follows wherever it is published, or to an address. */
export interface Redirect {
  /** The path it is registered at: no closing slash, no query. */
  path: string;
  /** The page it leads to, by entry id. */
  target: string | null;
  /** The address it leads to: another site, or a path on this one, with a query. */
  url: string | null;
  /** Where it leads now: the page's published path or the address. Null for a page that isn't published. */
  to: string | null;
  madeBy: RedirectMaker;
  createdBy: string | null;
  createdAt: string;
}

/** Where a redirect leads, as it is given: a path or an address, or a page by its entry id. */
export type RedirectTarget = string | { page: string };

export type RedirectResult = { ok: true; redirect: Redirect; changed: boolean } | { ok: false; problem: string };

/** One line of a redirects file, by its line number. */
export interface RedirectLine {
  line: number;
  from: string;
  to: string;
}

export interface RedirectImport {
  added: string[];
  changed: string[];
  unchanged: string[];
  /** Lines left out, with why. */
  skipped: (RedirectLine & { reason: string })[];
}

/** What the Redirects list asks for: a page of them, searched and sorted by a column. */
export interface RedirectPageQuery {
  search?: string;
  sort?: { column: "path" | "to" | "madeBy" | "createdAt"; direction: "asc" | "desc" };
  limit: number;
  offset: number;
}

export interface Redirects {
  /**
   * Where a request for `path` is sent, with the request's query (`search`) kept, or null. A published page at the path
   * always wins (null). A chain is followed to its end, so the answer is never another redirect (REDIR-4).
   */
  resolve(path: string, search?: string): Promise<string | null>;
  /** Every redirect, by path; with `search`, those whose path or destination contain it. */
  list(options?: { search?: string }): Promise<Redirect[]>;
  /** One page of them, searched and sorted as `list` is, with how many match (TABLE-3). */
  page(options: RedirectPageQuery): Promise<{ rows: Redirect[]; total: number }>;
  /** The redirects that lead to a page: to it by id, and addresses on this site that end at its published path. */
  leadingTo(page: string): Promise<Redirect[]>;
  /** Registers a redirect, or changes the one at the same path. Refused, with why, when it can't work. */
  add(from: string, to: RedirectTarget, options?: { user?: string | null; madeBy?: Exclude<RedirectMaker, "move"> }): Promise<RedirectResult>;
  /**
   * Changes the redirect at `path` (REDIR-8): its address, its destination or both, by adding's rules. It keeps who made
   * it and when, writes nothing when nothing changed, and leaves nothing at the old address when the address changes.
   */
  edit(path: string, from: string, to: RedirectTarget): Promise<RedirectResult>;
  /** True when there was one at the path. */
  remove(path: string): Promise<boolean>;
  /** Registers many at once (REDIR-3). The same lines twice change nothing. A chain is stored as its end. */
  importLines(lines: readonly RedirectLine[], options?: { user?: string | null }): Promise<RedirectImport>;
  /** Every redirect as a line of "from, to"; those to a page that isn't published are left out, and listed. */
  exportLines(): Promise<{ lines: { from: string; to: string }[]; skipped: { from: string; reason: string }[] }>;
  /**
   * Where each redirect that answers requests ends, by its path, in one read: those under a published page, or to a
   * page that isn't published, are left out. For drawing links to the end (REDIR-7); a request is still answered by `resolve`.
   */
  ends(): Promise<Map<string, string>>;
}

const BASE = "http://cms.invalid";
const MAX_HOPS = 20;

const stripSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") || "/" : path);

/**
 * A path a redirect can be registered at, as a request names it: one leading slash, no closing one, no query. Null for
 * anything else, so no request can name another site through it.
 */
export function redirectPath(input: string): string | null {
  const text = input.trim();
  if (!text.startsWith("/") || text.startsWith("//") || /[\\?#\s]/.test(text)) return null;
  const path = stripSlash(new URL(text, BASE).pathname);
  return path.startsWith("//") ? null : path;
}

/** A destination as it is typed: a path on this site, with any query, or an http(s) address of another site. */
export type ParsedTarget = { kind: "path"; path: string; rest: string } | { kind: "url"; url: string };

export function parseTarget(input: string): ParsedTarget | null {
  const text = input.trim();
  if (text === "" || /\s/.test(text)) return null;
  if (text.startsWith("/") && !text.startsWith("//") && !text.includes("\\")) {
    const url = new URL(text, BASE);
    if (url.origin !== BASE) return null;
    return { kind: "path", path: stripSlash(url.pathname), rest: url.search + url.hash };
  }
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? { kind: "url", url: url.href } : null;
  } catch {
    return null;
  }
}

/** An address with a request's query added: the address's own parameters first, and its fragment kept last. */
export function withQuery(address: string, search: string): string {
  const extra = search.startsWith("?") ? search.slice(1) : search;
  if (extra === "") return address;
  const hash = address.indexOf("#");
  const [base, fragment] = hash < 0 ? [address, ""] : [address.slice(0, hash), address.slice(hash)];
  return `${base}${base.includes("?") ? (base.endsWith("?") || base.endsWith("&") ? "" : "&") : "?"}${extra}${fragment}`;
}

interface Row {
  path: string;
  target: string | null;
  url: string | null;
  to: string | null;
  made_by: RedirectMaker;
  created_by: string | null;
  created_at: Date | string;
}

const toRedirect = (row: Row): Redirect => ({
  path: row.path,
  target: row.target,
  url: row.url,
  to: row.target ? row.to : row.url,
  madeBy: row.made_by,
  createdBy: row.created_by,
  createdAt: new Date(row.created_at).toISOString(),
});

/** Splits "from, to" lines (CSV: a field may be quoted). A first line of "from, to" is a heading; "#" starts a comment. */
export function parseRedirectFile(text: string): { lines: RedirectLine[]; problems: { line: number; text: string; reason: string }[] } {
  const lines: RedirectLine[] = [];
  const problems: { line: number; text: string; reason: string }[] = [];
  const rows = text.split(/\r?\n/);
  for (const [index, raw] of rows.entries()) {
    const line = index + 1;
    if (raw.trim() === "" || raw.trim().startsWith("#")) continue;
    const fields: string[] = [];
    let field = "";
    let quoted = false;
    for (let at = 0; at < raw.length; at++) {
      const character = raw[at]!;
      if (quoted) {
        if (character === '"' && raw[at + 1] === '"') {
          field += '"';
          at++;
        } else if (character === '"') quoted = false;
        else field += character;
      } else if (character === '"' && field.trim() === "") {
        field = "";
        quoted = true;
      } else if (character === ",") {
        fields.push(field.trim());
        field = "";
      } else field += character;
    }
    fields.push(field.trim());
    if (lines.length === 0 && problems.length === 0 && fields[0]?.toLowerCase() === "from" && fields[1]?.toLowerCase() === "to") continue;
    if (fields.length !== 2 || fields[0] === "" || fields[1] === "") problems.push({ line, text: raw, reason: "isn't two values, from and to" });
    else lines.push({ line, from: fields[0]!, to: fields[1]! });
  }
  return { lines, problems };
}

/** One line of a redirects file: quoted where a value holds a comma or a quote. */
export const redirectFileLine = (from: string, to: string) => [from, to].map((value) => (/[",]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value)).join(",");

/** `onChange` is called once after each call that changed any redirect, with the addresses whose answer changed: once for a whole import. */
export function createRedirects(config: Pick<CmsConfig, "pages">, db: Db, onChange?: (paths: string[]) => void | Promise<void>, codeAt?: (path: string) => Promise<CodePageDef | undefined>): Redirects {
  const pageTables = [...config.pages.keys()].map((name) => quote(tableName(name)));
  // A redirect names the page, so it leads to wherever that page is published now, however often it has moved.
  const pathOf = (id: string) => (pageTables.length > 0 ? `coalesce(${pageTables.map((table) => `(select p.path from ${table} p where p.entry_id = ${id} and p.stage = 'published')`).join(", ")})` : "null");
  const pageAt = (path: string) => (pageTables.length > 0 ? `(${pageTables.map((table) => `exists (select 1 from ${table} p where p.path = ${path} and p.stage = 'published')`).join(" or ")})` : "false");
  const columns = `r.path, r.target_id as target, r.to_url as url, ${pathOf("r.target_id")} as "to", r.made_by, r.created_by, r.created_at`;

  const published = async (tx: Queryable, path: string) => (await tx.query<{ here: boolean }>(`select ${pageAt("$1")} as here`, [path])).rows[0]!.here;
  const pageIdAt = async (tx: Queryable, path: string) => {
    for (const table of pageTables) {
      const { rows } = await tx.query<{ id: string }>(`select entry_id as id from ${table} where path = $1 and stage = 'published'`, [path]);
      if (rows[0]) return rows[0].id;
    }
    return null;
  };
  const rowAt = async (tx: Queryable, path: string) => (await tx.query<Row & { covered: boolean }>(`select ${columns}, ${pageAt("r.path")} as covered from ${REDIRECTS} r where r.path = $1`, [path])).rows[0];

  /**
   * Follows a destination on this site through any redirects to its end. `seen` holds the paths already passed, so a
   * loop is found: it ends as "loop". An address on another site, a published page, or a path nothing redirects is an end.
   */
  async function follow(tx: Queryable, start: ParsedTarget, seen: Set<string>): Promise<{ end: ParsedTarget; page: string | null } | "loop" | "nowhere"> {
    let current = start;
    let rest = "";
    for (let hop = 0; hop < MAX_HOPS; hop++) {
      if (current.kind === "url") return { end: { kind: "url", url: withQuery(current.url, rest) }, page: null };
      const query = mergeRest(current.rest, rest);
      const here = current.path;
      if (seen.has(here)) return "loop";
      const row = await rowAt(tx, here);
      if (!row || row.covered) return { end: { kind: "path", path: here, rest: query }, page: null };
      seen.add(here);
      if (row.target) {
        if (row.to === null) return "nowhere";
        return { end: { kind: "path", path: row.to, rest: query }, page: row.target };
      }
      current = parseTarget(row.url!) ?? { kind: "url", url: row.url! };
      rest = mergeRest(current.kind === "path" ? current.rest : "", query);
      if (current.kind === "path") current = { ...current, rest: "" };
    }
    return "loop";
  }

  const text = (target: ParsedTarget) => (target.kind === "url" ? target.url : target.path + target.rest);

  /** What `to` names, at its end: a page by id when it is a published page's own address, or else an address. */
  async function destination(tx: Queryable, from: string, to: RedirectTarget): Promise<{ target: string | null; url: string | null } | { problem: string }> {
    if (typeof to !== "string") {
      const { rows } = await tx.query<{ type: string }>("select type from cms_entries where id = $1", [to.page]);
      if (!rows[0] || !config.pages.has(rows[0].type)) return { problem: "That page doesn't exist." };
      return { target: to.page, url: null };
    }
    const parsed = parseTarget(to);
    if (!parsed) return { problem: "Enter an address on this site, such as /about, or a full web address that starts with https://." };
    if (parsed.kind === "path" && parsed.path === from) return { problem: "A redirect can't lead to its own address." };
    const followed = await follow(tx, parsed, new Set([from]));
    if (followed === "loop") return { problem: `This would send visitors in a circle: ${parsed.kind === "path" ? parsed.path : to} leads back to ${from}.` };
    if (followed === "nowhere") return { problem: `${parsed.kind === "path" ? parsed.path : to} leads to a page that isn't published.` };
    const { end } = followed;
    if (end.kind === "url") return { target: null, url: end.url };
    const page = followed.page ?? (await pageIdAt(tx, end.path));
    // A page built into the site is there with nothing published (ROUTE-2).
    if (!page && (await codeAt?.(end.path))) return { target: null, url: text(end) };
    if (!page) return { problem: `Nothing is published at ${end.path}.` };
    return end.rest === "" ? { target: page, url: null } : { target: null, url: text(end) };
  }

  /** Redirects that led to `from` lead to where it leads now, so none answers with another redirect. */
  async function relink(tx: Queryable, from: string) {
    const { rows } = await tx.query<{ path: string; url: string }>(
      `select path, to_url as url from ${REDIRECTS} where to_url = $1 or left(to_url, length($1) + 1) in ($1 || '?', $1 || '#')`,
      [from],
    );
    for (const row of rows) {
      const parsed = parseTarget(row.url);
      if (parsed?.kind !== "path" || parsed.path !== from) continue;
      const next = await destination(tx, row.path, row.url);
      if ("problem" in next) continue;
      await tx.query(`update ${REDIRECTS} set target_id = $2, to_url = $3 where path = $1`, [row.path, next.target, next.url]);
    }
  }

  async function add(tx: Queryable, input: string, to: RedirectTarget, user: string | null, madeBy: RedirectMaker): Promise<RedirectResult> {
    const from = redirectPath(input);
    if (!from) return { ok: false, problem: "Enter a path on this site that starts with /, such as /old-page." };
    if (await published(tx, from)) return { ok: false, problem: `${from} is the address of a published page, which always comes first.` };
    if (await codeAt?.(from)) return { ok: false, problem: `${from} is a page built into the site, which always comes first.` };
    const next = await destination(tx, from, to);
    if ("problem" in next) return { ok: false, problem: next.problem };
    const before = await rowAt(tx, from);
    const changed = !before || before.target !== next.target || before.url !== next.url;
    if (changed) {
      await tx.query(
        `insert into ${REDIRECTS} (path, target_id, to_url, made_by, created_by) values ($1, $2, $3, $4, $5)
         on conflict (path) do update set target_id = excluded.target_id, to_url = excluded.to_url, made_by = excluded.made_by, created_by = excluded.created_by, created_at = now()`,
        [from, next.target, next.url, madeBy, user],
      );
      await relink(tx, from);
    }
    return { ok: true, redirect: toRedirect((await rowAt(tx, from))!), changed };
  }

  /** Thrown inside an edit's transaction to undo what it did, and caught as the edit's answer. */
  class Refused extends Error {}

  return {
    async resolve(path, search = "") {
      const from = stripSlash(path);
      if (!from.startsWith("/") || from.startsWith("//")) return null;
      const row = await rowAt(db, from);
      if (!row || row.covered) return null;
      const followed = await follow(db, { kind: "path", path: from, rest: "" }, new Set());
      if (typeof followed === "string") return null;
      const end = followed.end;
      // Nothing but what is stored can lead off this site: a request only adds its query.
      return withQuery(text(end), search);
    },
    async list(options = {}) {
      const words = searchWords(options.search);
      const { rows } = await db.query<Row>(`select ${columns} from ${REDIRECTS} r order by r.path`);
      return rows.map(toRedirect).filter((row) => hasEveryWord([row.path, row.to], words));
    },
    async page(options) {
      const params = searchWords(options.search).map(likeWord);
      const where = params.length === 0 ? "true" : params.map((_, index) => `(x.path ilike $${index + 1} or coalesce(x."to", x.url, '') ilike $${index + 1})`).join(" and ");
      const key = { path: "x.path", to: `coalesce(x."to", x.url)`, madeBy: "x.made_by", createdAt: "x.created_at" }[options.sort?.column ?? "path"];
      const direction = options.sort?.direction === "desc" ? "desc" : "asc";
      const from = `(select ${columns} from ${REDIRECTS} r) x`;
      const [found, counted] = await Promise.all([
        db.query<Row>(`select * from ${from} where ${where} order by ${key} ${direction} nulls last, x.path asc limit ${Math.max(0, Math.floor(options.limit))} offset ${Math.max(0, Math.floor(options.offset))}`, params),
        db.query<{ count: number }>(`select count(*)::int as count from ${from} where ${where}`, params),
      ]);
      return { rows: found.rows.map(toRedirect), total: counted.rows[0]?.count ?? 0 };
    },
    async leadingTo(page) {
      const { rows } = await db.query<{ path: string | null }>(`select ${pathOf("$1")} as path`, [page]);
      const path = rows[0]?.path ?? null;
      const { rows: found } = await db.query<Row>(
        `select ${columns} from ${REDIRECTS} r where r.target_id = $1 ${path === null ? "" : "or r.to_url = $2 or left(r.to_url, length($2) + 1) in ($2 || '?', $2 || '#')"} order by r.path`,
        path === null ? [page] : [page, path],
      );
      return found.map(toRedirect);
    },
    async add(from, to, options = {}) {
      const result = await db.transaction((tx) => add(tx, from, to, options.user ?? null, options.madeBy ?? "person"));
      if (result.ok && result.changed) await onChange?.([result.redirect.path]);
      return result;
    },
    async edit(path, input, to) {
      const was = redirectPath(path) ?? path;
      let result: RedirectResult;
      try {
        result = await db.transaction(async (tx): Promise<RedirectResult> => {
          const before = await rowAt(tx, redirectPath(path) ?? path);
          if (!before) return { ok: false, problem: "This redirect was removed. Add it again instead." };
          const from = redirectPath(input);
          if (!from) return { ok: false, problem: "Enter a path on this site that starts with /, such as /old-page." };
          const moved = from !== before.path;
          if (moved && (await rowAt(tx, from))) return { ok: false, problem: `${from} is redirected already. Change that redirect, or remove it first.` };
          if (await published(tx, from)) return { ok: false, problem: `${from} is the address of a published page, which always comes first.` };
          // A new address replaces the old one: the old one leads nowhere from now on, so a loop through it isn't one.
          if (moved) await tx.query(`delete from ${REDIRECTS} where path = $1`, [before.path]);
          const next = await destination(tx, from, to);
          if ("problem" in next) throw new Refused(next.problem);
          const changed = moved || before.target !== next.target || before.url !== next.url;
          if (!changed) return { ok: true, redirect: toRedirect(before), changed };
          if (moved) {
            await tx.query(`insert into ${REDIRECTS} (path, target_id, to_url, made_by, created_by, created_at) values ($1, $2, $3, $4, $5, $6)`, [from, next.target, next.url, before.made_by, before.created_by, before.created_at]);
          } else await tx.query(`update ${REDIRECTS} set target_id = $2, to_url = $3 where path = $1`, [from, next.target, next.url]);
          await relink(tx, from);
          return { ok: true, redirect: toRedirect((await rowAt(tx, from))!), changed };
        });
      } catch (error) {
        if (error instanceof Refused) return { ok: false, problem: error.message };
        throw error;
      }
      if (result.ok && result.changed) await onChange?.([...new Set([was, result.redirect.path])]);
      return result;
    },
    async remove(path) {
      const from = redirectPath(path) ?? path;
      const { rows } = await db.query(`delete from ${REDIRECTS} where path = $1 returning path`, [from]);
      if (rows.length > 0) await onChange?.([from]);
      return rows.length > 0;
    },
    async importLines(lines, options = {}) {
      const done = await db.transaction(async (tx) => {
        const result: RedirectImport = { added: [], changed: [], unchanged: [], skipped: [] };
        // A line whose destination is another line's address goes to that line's end, whatever order they come in.
        const byFrom = new Map<string, RedirectLine>();
        const usable: (RedirectLine & { path: string })[] = [];
        for (const line of lines) {
          const path = redirectPath(line.from);
          if (!path) result.skipped.push({ ...line, reason: "the address to redirect isn't a path on this site" });
          else if (byFrom.has(path)) result.skipped.push({ ...line, reason: `${path} is redirected on line ${byFrom.get(path)!.line} already` });
          else {
            byFrom.set(path, line);
            usable.push({ ...line, path });
          }
        }
        const endOf = async (line: RedirectLine & { path: string }): Promise<string | { reason: string }> => {
          let to = line.to;
          const seen = new Set([line.path]);
          for (let hop = 0; hop < MAX_HOPS; hop++) {
            const parsed = parseTarget(to);
            if (parsed?.kind !== "path") return to;
            const next = byFrom.get(parsed.path);
            if (!next || (await published(tx, parsed.path))) return to;
            if (seen.has(parsed.path)) return { reason: `it makes a loop through ${parsed.path}` };
            seen.add(parsed.path);
            const onward = parseTarget(next.to);
            to = onward?.kind === "path" ? onward.path + mergeRest(onward.rest, parsed.rest) : next.to;
          }
          return { reason: "it makes a loop" };
        };
        for (const line of usable) {
          const end = await endOf(line);
          if (typeof end !== "string") {
            result.skipped.push({ ...line, reason: end.reason });
            continue;
          }
          const existed = (await rowAt(tx, line.path)) !== undefined;
          const done = await add(tx, line.path, end, options.user ?? null, "import");
          if (!done.ok) result.skipped.push({ ...line, reason: done.problem });
          else (done.changed ? (existed ? result.changed : result.added) : result.unchanged).push(line.path);
        }
        return result;
      });
      if (done.added.length + done.changed.length > 0) await onChange?.([...done.added, ...done.changed]);
      return done;
    },
    async ends() {
      const { rows } = await db.query<{ path: string; to: string | null }>(
        `select r.path, case when r.target_id is null then r.to_url else ${pathOf("r.target_id")} end as "to" from ${REDIRECTS} r where not ${pageAt("r.path")}`,
      );
      return new Map(rows.flatMap((row) => (row.to === null ? [] : [[row.path, row.to] as const])));
    },
    async exportLines() {
      const { rows } = await db.query<Row>(`select ${columns} from ${REDIRECTS} r order by r.path`);
      const lines: { from: string; to: string }[] = [];
      const skipped: { from: string; reason: string }[] = [];
      for (const row of rows.map(toRedirect)) {
        if (row.to === null) skipped.push({ from: row.path, reason: "it leads to a page that isn't published" });
        else lines.push({ from: row.path, to: row.to });
      }
      return { lines, skipped };
    },
  };
}

/** Two queries (each "?a=1" or "", perhaps with a "#fragment") as one: the first's parameters, then the second's. */
function mergeRest(first: string, second: string): string {
  const split = (rest: string): [string, string] => {
    const hash = rest.indexOf("#");
    return hash < 0 ? [rest, ""] : [rest.slice(0, hash), rest.slice(hash)];
  };
  const [one, oneHash] = split(first);
  const [two, twoHash] = split(second);
  const params = [one.replace(/^\?/, ""), two.replace(/^\?/, "")].filter(Boolean).join("&");
  return `${params ? `?${params}` : ""}${oneHash || twoHash}`;
}
