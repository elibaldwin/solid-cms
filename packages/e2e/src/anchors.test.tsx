import { FRAGMENT, emptyQueryResult, fieldsOf, initialValues, isQuery, itemOf, presentProps, type AnyField, type CmsConfig } from "@cms/core";
import { render } from "@solidjs/web";
import { createComponent, flush } from "solid-js";
import { expect, test } from "vitest";
import news from "../../../apps/demo-news/cms.config";
import restaurant from "../../../apps/demo-restaurant/cms.config";
import store from "../../../apps/demo-store/cms.config";
import reference from "../../../apps/reference/cms.config";

// A stand-in for an entry or a value from another system: whatever is read from it is another stand-in, which
// reads as a date when drawn (it does for a title too), as an empty list when called or iterated, and as 0 in sums.
const entry = (): unknown =>
  new Proxy(() => [], {
    get: (_, key) => {
      if (key === Symbol.toPrimitive) return (hint: string) => (hint === "number" ? 0 : "2026-01-01");
      if (key === Symbol.iterator) return () => [][Symbol.iterator]();
      if (key === "length") return 0;
      if (typeof key === "symbol" || key === "then") return undefined;
      return entry();
    },
  });

function sample(field: AnyField): unknown {
  if (isQuery(field)) return { ...emptyQueryResult(), items: [entry()], total: 1, pages: 1 };
  if (field.kind === "date" || field.kind === "datetime") return "2026-01-01T00:00:00Z";
  if (field.kind === "ref" || field.kind === "external") return entry();
  if (field.kind === "refs" || field.kind === "array") return [];
  if (field.kind === "link") return { href: "#", type: "external", url: "#" };
  if (field.kind === "asset") return { url: "/x.png", width: 10, height: 10, alt: "" };
  if (field.kind === "richText") return { type: "doc", content: [] };
  if (field.kind === "menu") return { name: "Menu", items: [] };
  const nested = fieldsOf(field);
  if (nested) return Object.fromEntries(Object.entries(nested).map(([name, child]) => [name, sample(child)]));
  if (itemOf(field)) return [];
  return undefined;
}

const configs = { reference, news, store, restaurant } as Record<string, CmsConfig>;

test("STYLEUI-9: every component of every site puts a block's anchor on the element that carries its class", async () => {
  const missing: string[] = [];
  let probed = 0;
  for (const [site, config] of Object.entries(configs)) {
    for (const def of config.components.values()) {
      if (def.name === FRAGMENT || def.wrapper) continue;
      const impl = def.impl as { preload?: () => Promise<{ default: unknown }> };
      const loaded = impl.preload ? (await impl.preload()).default : def.impl;
      const values: Record<string, unknown> = presentProps(def.props, initialValues(def.props));
      for (const [name, field] of Object.entries(def.props)) values[name] ??= sample(field);
      for (const slot of Object.keys(def.slots)) values[slot] = [];
      const host = document.createElement("div");
      try {
        const dispose = render(() => createComponent(loaded as never, { ...values, id: "probe-anchor", class: "probe-class" }), host);
        flush();
        // Drawing nothing at all, for want of data, is fine. Drawing something is drawing it with the anchor.
        if (host.querySelector("*") && !host.querySelector(".probe-class#probe-anchor")) missing.push(`${site}: ${def.name}: ${host.innerHTML.slice(0, 100)}`);
        dispose();
      } catch (error) {
        missing.push(`${site}: ${def.name} (${String(error).slice(0, 120)})`);
      }
      probed++;
    }
  }
  expect(probed).toBeGreaterThan(60);
  expect(missing).toEqual([]);
});
