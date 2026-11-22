import { pageCss, tokenVar, type CmsConfig } from "@cms/core";
import { tokens } from "../schema/tokens";
import { siteCss } from "./css";
import css from "./tokens-page.css?inline";

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!);
const swatch = (name: string, value: string | number) =>
  `<li class="tokens-swatch"><div class="tokens-chip" style="background:var(${tokenVar(name)})"></div><code>${escape(name)}</code><span class="tokens-value">${escape(String(value))}</span></li>`;

/** The tokens of a group, by the first part of their name after it: a scale's steps together. */
function groupsOf(config: CmsConfig, group: string): [string, [string, string | number][]][] {
  const out = new Map<string, [string, string | number][]>();
  for (const [name, value] of Object.entries(config.tokens)) {
    if (!name.startsWith(`${group}.`)) continue;
    const parts = name.split(".");
    const key = parts.length > 2 ? parts.slice(0, -1).join(".") : group;
    out.set(key, [...(out.get(key) ?? []), [name, value]]);
  }
  return [...out];
}

/**
 * TOK-5: every color, type style, spacing and radius, for the owner's look. It is under /admin, for whoever is signed
 * in, so it adds no public route (BASE-2).
 */
export function tokensPage(config: CmsConfig): Response {
  const desktop = config.tokensAt.md ?? {};
  const colors = ["palette", "color", "banner", "highlight"]
    .map((group) => groupsOf(config, group).map(([name, list]) => `<h3>${escape(name)}</h3><ul class="tokens-swatches">${list.map(([each, value]) => swatch(each, value)).join("")}</ul>`).join(""))
    .join("");
  const types = Object.entries(tokens.type)
    .map(([style, properties]) => {
      const values = Object.keys(properties).map((property) => {
        const name = `type.${style}.${property}`;
        const mobile = String(config.tokens[name]);
        return `${property} ${escape(mobile)}${name in desktop ? ` (from md, ${escape(String(desktop[name]))})` : ""}`;
      });
      return `<div class="tokens-row"><span class="tokens-value">${values.join("<br>")}</span><p class="type-${style}">${escape(style)}: Where the money comes from, and where it goes</p></div>`;
    })
    .join("");
  const rows = (group: string, draw: (name: string) => string) =>
    Object.entries(config.tokens)
      .filter(([name]) => name.startsWith(`${group}.`))
      .map(([name, value]) => `<div class="tokens-row"><span><code>${escape(name)}</code> <span class="tokens-value">${escape(String(value))}</span></span>${draw(name)}</div>`)
      .join("");
  const others = ["breakpoint", "max-width", "size", "font", "text", "focus", "link", "button"]
    .flatMap((group) => Object.entries(config.tokens).filter(([name]) => name.startsWith(`${group}.`)))
    .map(([name, value]) => `<tr><th scope="row"><code>${escape(name)}</code></th><td class="tokens-value">${escape(String(value))}${name in desktop ? `, from md ${escape(String(desktop[name]))}` : ""}</td></tr>`)
    .join("");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Design tokens</title><meta name="robots" content="noindex"><style>${pageCss(config, [])}${siteCss()}${css}</style></head><body class="tokens-page">
<h1 class="type-display-2">Design tokens</h1>
<p class="tokens-intro type-body-md">Every token the site's styles use, from src/schema/tokens.ts.</p>
<h2 class="type-display-3">Colors</h2>${colors}
<h2 class="type-display-3">Type styles</h2><div class="tokens-rows">${types}</div>
<h2 class="type-display-3">Spacing</h2><div class="tokens-rows">${rows("spacing", (name) => `<div class="tokens-bar" style="inline-size:var(${tokenVar(name)})"></div>`)}</div>
<h2 class="type-display-3">Radius</h2><div class="tokens-rows">${rows("radius", (name) => `<div class="tokens-box" style="border-radius:var(${tokenVar(name)})"></div>`)}</div>
<h2 class="type-display-3">Shadow</h2><div class="tokens-rows">${rows("shadow", (name) => `<div class="tokens-shadow" style="box-shadow:var(${tokenVar(name)})"></div>`)}</div>
<h2 class="type-display-3">Everything else</h2><table class="tokens-table"><tbody>${others}</tbody></table>
</body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
