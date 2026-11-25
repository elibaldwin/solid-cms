import { regionBlock, type CmsConfig } from "./schema/config";
import { ensureRegions, type Cms } from "./server";

/**
 * Fills each component region's fragment again from its initial content, and publishes it. For after an import into
 * a reset database, where the regions were made before the content their initial reads was loaded. Returns the ids.
 */
export async function refillRegions(cms: Pick<Cms, "get" | "create" | "save" | "publish" | "find">, config: CmsConfig): Promise<string[]> {
  await ensureRegions(cms, config);
  const filled: string[] = [];
  for (const region of config.regions.values()) {
    if (!region.component || !region.initial) continue;
    const props = await region.initial({ find: (type, options) => cms.find(type, options as never) as Promise<Record<string, unknown>[]> });
    await cms.save(region.fragment, { name: region.label, blocks: [regionBlock(region, props)], params: [] });
    await cms.publish(region.fragment);
    filled.push(region.fragment);
  }
  return filled;
}
