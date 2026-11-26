// LIST-1: "bun run listings". One topic listing for each category with an address, as the live site has one at
// /<category>/index: a page that names its category, published, made again if it is missing and brought up to date if
// its title, address or category changed. The live site answers only an address of one segment (/crime/), and has none
// for the internal category. "bun scripts/listings.ts [database url]"; import:full runs it after the load.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";
import { url as appUrl } from "../cms.db";

type Cms = ReturnType<typeof createCms>;

export const LISTING_TYPE = "category-index-page";
const INTERNAL = "_internal_use_only_";

/** Where a category's listing is, or undefined for a category the live site has none for. */
export function listingPath(category: { name?: unknown; url?: unknown }): string | undefined {
  if (typeof category.url !== "string" || typeof category.name !== "string") return undefined;
  if (category.name.toLowerCase().includes(INTERNAL)) return undefined;
  const match = /^\/([^/?#]+)\/$/.exec(category.url.trim());
  return match ? `/${match[1]}/index` : undefined;
}

export interface ListingsReport {
  made: string[];
  updated: string[];
  unchanged: string[];
  /** Categories with no listing, and why. */
  without: string[];
}

/** Makes or updates each category's listing, and publishes it. */
export async function makeListings(cms: Cms): Promise<ListingsReport> {
  const report: ListingsReport = { made: [], updated: [], unchanged: [], without: [] };
  const categories = (await cms.find("category", { select: { name: true, url: true }, limit: 1000 })) as { id: string; name?: string; url?: string }[];
  for (const category of categories) {
    const path = listingPath(category);
    if (!path) {
      report.without.push(`${category.name ?? category.id} (${category.url ?? "no address"})`);
      continue;
    }
    const id = `listing-${category.id}`;
    const data = { title: `US ${category.name} articles`, path, category: category.id };
    const existing = await cms.get(id);
    if (!existing) {
      await cms.create(LISTING_TYPE, data, { id });
      report.made.push(path);
    } else if (Object.entries(data).some(([name, value]) => existing.data?.[name] !== value)) {
      await cms.save(id, data);
      report.updated.push(path);
    } else {
      report.unchanged.push(path);
    }
    await cms.publish(id);
  }
  return report;
}

if (import.meta.main) {
  const db = createPostgresDb(process.argv[2] ?? process.env.DATABASE_URL ?? appUrl, { max: 2 });
  try {
    const report = await makeListings(createCms({ config, db }));
    console.log(`Topic listings: ${report.made.length} made, ${report.updated.length} updated, ${report.unchanged.length} as they were.`);
    for (const path of [...report.made, ...report.updated]) console.log(`  ${path}`);
    if (report.without.length) console.log(`No listing, as on the live site: ${report.without.join(", ")}.`);
  } finally {
    await db.close();
  }
}
