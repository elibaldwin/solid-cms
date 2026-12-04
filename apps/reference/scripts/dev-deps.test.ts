import { expect, test } from "bun:test";
import { coldStart } from "@cms/e2e/cold";
import { join } from "node:path";

const app = join(import.meta.dir, "..");

test("OPTDEP-1: a dev server started on an empty dependency cache answers a page with islands, the editor and its preview with no 504, and optimizes no dependency again", async () => {
  const result = await coldStart({
    app,
    port: 4192 + Number(process.env.CMS_PORT_OFFSET ?? 0),
    async visit(context) {
      const page = await context.newPage();
      await page.goto("/", { waitUntil: "networkidle" });
      await context.request.post("/admin/login", { form: { username: "admin", password: "admin" }, maxRedirects: 0 });
      await page.goto("/admin/pages/page-home");
      await page.getByRole("treeitem").first().waitFor({ timeout: 30_000 });
      await page.frameLocator('iframe[src*="/admin/preview"]').locator("#cms-root > *").first().waitFor({ timeout: 30_000 });
    },
  });
  expect(result).toEqual({ outdated: [], late: [] });
}, 120_000);
