import type { Block } from "@cms/core";
import type { Collected } from "./collect";
import { LOOK_PROPS } from "./pick";
import { scorePage, type Rule, type Tally } from "./score";

/** A block's look, as the sample picks pages by it: its variant and the look props it sets, as "size=Small, variant=Tall". */
export function lookOf(block: Pick<Block, "props" | "variant">): string | undefined {
  const parts = Object.entries(block.props)
    .filter(([name, value]) => LOOK_PROPS.has(name) && typeof value === "string" && value !== "")
    .map(([name, value]) => `${name}=${value as string}`);
  if (typeof block.variant === "string" && block.variant) parts.push(`variant=${block.variant}`);
  return parts.length ? [...new Set(parts)].sort().join(", ") : undefined;
}

/**
 * MATCH-5: a page's scores by variant. Each block with a look is scored as "Component · look"; only those rows are kept.
 * A component a scoring rule names isn't split, so the rule still finds it by its name.
 */
export function variantScores(live: Collected, here: Collected, types: ReadonlyMap<string, string>, looks: ReadonlyMap<string, string>, rules: readonly Rule[]): Record<string, Tally> {
  const ruled = new Set(rules.flatMap((rule) => [...(rule.components ?? []), ...(rule.byPlace?.components ?? [])]));
  const split = (id: string, name: string | null | undefined) => (name && !ruled.has(name) && looks.has(id) ? `${name} · ${looks.get(id)}` : name);
  const rename = (page: Collected): Collected => ({ ...page, blocks: page.blocks.map((block) => (block.name ? { ...block, name: split(block.id, block.name) ?? null } : block)) });
  const splitTypes = new Map([...types].map(([id, type]) => [id, split(id, type)!]));
  const score = scorePage(rename(live), rename(here), splitTypes, rules);
  return Object.fromEntries(Object.entries(score.components).filter(([component]) => component.includes(" · ")));
}
