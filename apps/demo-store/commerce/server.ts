import { catalog, type CatalogItem } from "./catalog";

/**
 * A stand-in for a commerce platform: a separate HTTP API that owns prices, stock and orders, as Fernhill's would.
 * The site reads it in one call per page (the CMS's "commerce" source) and posts orders to it.
 *
 *   GET  /products?ids=a,b,c   the items asked for, by id
 *   GET  /search?q=tent        items whose title has the words, for the editor's picker
 *   POST /orders               { lines: [{ id, variant, quantity }] } → { order, total } or 409 when stock is short
 *   GET  /stats                how many calls each route has had, for tests
 *
 * Run it alone with `bun commerce/server.ts` (port 4390, or COMMERCE_PORT).
 */
export function startCommerce(port: number) {
  const byId = new Map(catalog.map((item) => [item.id, structuredClone(item)]));
  const stats = { products: 0, search: 0, orders: 0 };
  let orders = 0;
  const json = (body: unknown, status = 200) => Response.json(body, { status });
  return Bun.serve({
    port,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/products") {
        stats.products++;
        const ids = (url.searchParams.get("ids") ?? "").split(",").filter(Boolean);
        return json(Object.fromEntries(ids.flatMap((id) => (byId.has(id) ? [[id, byId.get(id)!]] : []))));
      }
      if (url.pathname === "/search") {
        stats.search++;
        const words = (url.searchParams.get("q") ?? "").toLowerCase().split(/\s+/).filter(Boolean);
        const found = [...byId.values()].filter((item) => words.every((word) => item.title.toLowerCase().includes(word)));
        return json(found.slice(0, 20));
      }
      if (url.pathname === "/orders" && request.method === "POST") {
        stats.orders++;
        const { lines } = (await request.json()) as { lines: { id: string; variant: string; quantity: number }[] };
        let total = 0;
        for (const line of lines) {
          const variant = byId.get(line.id)?.variants.find((each) => each.key === line.variant);
          if (!variant || variant.stock < line.quantity || line.quantity < 1) return json({ error: `Not enough ${byId.get(line.id)?.title ?? line.id} in stock.` }, 409);
          total += byId.get(line.id)!.price * line.quantity;
        }
        for (const line of lines) byId.get(line.id)!.variants.find((each) => each.key === line.variant)!.stock -= line.quantity;
        orders++;
        return json({ order: `FH-${String(1000 + orders)}`, total: Math.round(total * 100) / 100 });
      }
      if (url.pathname === "/stats") return json(stats);
      return json({ error: "Not found." }, 404);
    },
  });
}

export type { CatalogItem };

if (import.meta.main) {
  const server = startCommerce(Number(process.env.COMMERCE_PORT ?? 4390));
  console.log(`The mock commerce service is at http://localhost:${server.port}`);
}
