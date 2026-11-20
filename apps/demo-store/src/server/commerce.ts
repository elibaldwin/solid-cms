import type { ExternalSource } from "@cms/core/server";
import type { CatalogItem } from "../../commerce/server";

/**
 * Where the commerce platform is. COMMERCE_URL points at a real one; without it, the demo starts its mock on
 * COMMERCE_PORT (4390) the first time it is needed, and fails if something else holds the port, in this process but reached only over HTTP, as a platform would be.
 */
const holder = globalThis as { __fernCommerce?: Promise<string> };
export function commerceUrl(): Promise<string> {
  if (process.env.COMMERCE_URL) return Promise.resolve(process.env.COMMERCE_URL);
  return (holder.__fernCommerce ??= (async () => {
    const port = Number(process.env.COMMERCE_PORT ?? 4390);
    // Its own mock, or nothing: whatever else answers on the port (another run's, say) isn't this site's (TEST-2).
    const { startCommerce } = await import("../../commerce/server");
    try {
      startCommerce(port);
    } catch (error) {
      throw new Error(`The mock commerce platform can't listen on port ${port}: ${(error as Error).message}. Set COMMERCE_PORT to a free port, or COMMERCE_URL to a running service.`);
    }
    return `http://localhost:${port}`;
  })());
}

/** The CMS's "commerce" source: every product id a page holds, in one request. */
export const commerceSource: ExternalSource = {
  async resolve(ids) {
    const response = await fetch(`${await commerceUrl()}/products?ids=${ids.map(encodeURIComponent).join(",")}`);
    if (!response.ok) throw new Error(`The commerce service answered ${response.status}.`);
    return (await response.json()) as Record<string, CatalogItem>;
  },
};

export async function searchCatalog(words: string): Promise<CatalogItem[]> {
  return (await fetch(`${await commerceUrl()}/search?q=${encodeURIComponent(words)}`)).json() as Promise<CatalogItem[]>;
}

export async function placeOrder(lines: { id: string; variant: string; quantity: number }[]): Promise<{ order: string; total: number } | { error: string }> {
  const response = await fetch(`${await commerceUrl()}/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lines }) });
  return (await response.json()) as { order: string; total: number } | { error: string };
}
