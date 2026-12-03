import type { Block } from "@cms/core";
import { createContext, useContext } from "solid-js";

export const ISLAND_DATA_ID = "cms-islands";
/** Where a value the page holds once is written: `cms-shared-<key>`. */
export const SHARED_DATA_ID = "cms-shared";
/** What an island's data holds in place of a value the page holds once. */
const SHARED_REF = "$cms-shared";

/** The interactive components of a site, by registered name. The client entry imports this map and not the config. */
export type IslandMap = Readonly<Record<string, (props: never) => unknown>>;

/** Names of the config's interactive components that aren't in the map, or are there as something else. They would never hydrate. */
export function missingIslands(config: { components: ReadonlyMap<string, { mode: string; impl: unknown }> }, islands: IslandMap): string[] {
  return [...config.components.entries()].filter(([name, def]) => def.mode === "interactive" && islands[name] !== def.impl).map(([name]) => name);
}

/** What the client needs to hydrate one interactive block. Static children are reduced to a count per slot. */
export interface IslandData {
  id: string;
  type: string;
  props: Record<string, unknown>;
  slots: Record<string, number>;
}

/** Hydration ids must be prefix-free, because the client claims nodes by key prefix. Block ids never contain ":". */
export const islandRenderId = (blockId: string) => `${blockId}:`;

export function islandData(block: Block, props: Record<string, unknown>): IslandData {
  const slots: Record<string, number> = {};
  for (const [name, children] of Object.entries(block.slots ?? {})) slots[name] = children.length;
  return { id: block.id, type: block.type, props, slots };
}

/** JSON that is safe inside a script element. */
export const scriptJson = (value: unknown) =>
  JSON.stringify(value).replace(/[<>&]/g, (char) => "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0"));

const SHARED = Symbol.for("cms.shared");

/** A value the page holds once, however many islands are given it (ISLAND-2). */
export interface Shared<T = unknown> {
  readonly [SHARED]: string;
  readonly value: T;
}

/**
 * Gives an island a value the page holds once (ISLAND-2): the page writes it once, under `name`, and each island's
 * data carries a reference to it. The island reads it as any prop, and it is parsed when first read. On the server and
 * in the editor's preview the component is handed the value itself.
 */
export const shared = <T>(name: string, value: T): Shared<T> => ({ [SHARED]: name, value });

export const isShared = (value: unknown): value is Shared => typeof value === "object" && value !== null && SHARED in value;

/** A prop's value as the component is handed it. */
export const sharedValue = (value: unknown) => (isShared(value) ? value.value : value);

/** The keys of the values a page has written so far, so each is written once (ISLAND-2). */
const WrittenContext = createContext<Set<string> | null>(null);
export const WrittenValues = WrittenContext;
export const useWritten = () => useContext(WrittenContext);

const hashOf = (text: string) => {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at++) hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193);
  return (hash >>> 0).toString(36);
};

/**
 * An island's props as its data carries them, and the values the page holds once that they point at: each written
 * where it is first given, unless `written` says the page has it already.
 */
export function encodeIslands(islands: readonly IslandData[], written: Set<string>): { islands: IslandData[]; values: [key: string, json: string][] } {
  const values: [string, string][] = [];
  const encoded = islands.map((island) => {
    const props: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(island.props)) {
      if (!isShared(value)) {
        props[name] = value;
        continue;
      }
      const json = scriptJson(value.value ?? null);
      const key = `${value[SHARED].replace(/[^a-zA-Z0-9-]+/g, "-")}-${hashOf(json)}`;
      if (!written.has(key)) {
        written.add(key);
        values.push([key, json]);
      }
      props[name] = { [SHARED_REF]: key };
    }
    return { ...island, props };
  });
  return { islands: encoded, values };
}

const parsed = new Map<string, unknown>();

/** An island's props as the client hands them over: a value the page holds once is read from the page when first read. */
export function decodeProps(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(props)) {
    const key = typeof value === "object" && value !== null ? (value as Record<string, unknown>)[SHARED_REF] : undefined;
    if (typeof key !== "string") {
      out[name] = value;
      continue;
    }
    Object.defineProperty(out, name, {
      enumerable: true,
      get: () => {
        if (!parsed.has(key)) parsed.set(key, JSON.parse(document.getElementById(`${SHARED_DATA_ID}-${key}`)?.textContent || "null"));
        return parsed.get(key);
      },
    });
  }
  return out;
}

const ISLAND_SCRIPT = new RegExp(`<script type="application/json" id="${ISLAND_DATA_ID}`);

/**
 * A published page's client script, once it is drawn: none when it drew no island, so its preloads and Solid's
 * hydration bootstrap go too; else the entry as it was written (the module script with the id `cms-entry`). The page's
 * islands decide it, the route's own (`PageIsland`) as well as its blocks'.
 */
export function finishIslands(html: string): string {
  if (ISLAND_SCRIPT.test(html)) return html;
  return html
    .replace(/<link rel="modulepreload"[^>]*>/g, "")
    .replace(/<script type="module" async src="[^"]+" id="cms-entry"><\/script>/, "")
    .replace(/<script\b[^>]*>[^<]*_\$HY[^<]*<\/script>/g, "");
}
