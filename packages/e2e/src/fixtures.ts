import { test as base, expect } from "@playwright/test";
import { relative } from "node:path";
import { callEffects, pageReads, record } from "./audit";

// Every app's tests use these (ONE-3): a console that must stay clean, HTTP errors named, and a signed-in browser.

interface AuditLog {
  writes: Set<string>;
  reads: Set<string>;
  created: Set<string>;
  pending: Promise<unknown>[];
}

/** What a stand-in host answers: an empty image. */
const STAND_IN = "<svg xmlns='http://www.w3.org/2000/svg' width='16' height='9'/>";

export const test = base.extend<{ consoleGuard: void; signedIn: void; dataAudit: void; auditLog: AuditLog; standIns: void }, { standInHosts: string[] }>({
  /** Hosts the app's pages may ask (an image host the live site uses) that a test never does: each answers a stand-in. */
  standInHosts: [[], { option: true, scope: "worker" }],
  standIns: [
    async ({ context, standInHosts }, use) => {
      for (const host of standInHosts) await context.route((url) => url.host === host, (route) => route.fulfill({ contentType: "image/svg+xml", body: STAND_IN }));
      await use();
    },
    { auto: true },
  ],
  // Playwright reads a fixture's dependencies from its first parameter, so one that has none takes `{}`.
  // oxlint-disable-next-line no-empty-pattern
  auditLog: async ({}, use) => use({ writes: new Set(), reads: new Set(), created: new Set(), pending: [] }),
  /** The anonymous `request` fixture, whose answers' cache tags are what a spec reads without a browser. */
  request: async ({ request, auditLog }, use) => {
    await use(
      new Proxy(request, {
        get(target, key) {
          const value: unknown = Reflect.get(target, key);
          if (typeof value !== "function") return value;
          return async (...args: unknown[]) => {
            const answer: unknown = await (value as (...given: unknown[]) => Promise<unknown>).apply(target, args);
            const headers = (answer as { headers?: () => Record<string, string> } | undefined)?.headers;
            if (typeof headers === "function") for (const id of pageReads(headers.call(answer)["x-cms-tags"])) auditLog.reads.add(id);
            return answer;
          };
        },
      }),
    );
  },
  /** TEST-7: what this test changed and read, for the check after the run. */
  dataAudit: [
    async ({ page, auditLog }, use, testInfo) => {
      const { writes, reads, created, pending } = auditLog;
      page.on("response", (response) => {
        const url = new URL(response.url());
        const call = /\/api\/(\w+)$/.exec(url.pathname)?.[1];
        if (call && response.request().method() === "POST") {
          const args = ((response.request().postDataJSON() as { args?: unknown[] } | null)?.args ?? []) as unknown[];
          const answered = response.json().then(
            (answer: unknown) => {
              const effects = callEffects(call, args, answer);
              for (const id of effects.writes) writes.add(id);
              for (const id of effects.reads) reads.add(id);
              for (const id of effects.created) created.add(id);
            },
            () => {},
          );
          pending.push(answered);
        } else for (const id of pageReads(response.headers()["x-cms-tags"])) reads.add(id);
      });
      await use();
      await Promise.allSettled(pending);
      record({ project: testInfo.project.name, file: relative(testInfo.project.testDir, testInfo.file), writes: [...writes], reads: [...reads], created: [...created] });
    },
    { auto: true },
  ],
  /** Every test fails if the page logs a console warning or error, or throws. */
  consoleGuard: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        const type = message.type();
        if (type === "error" || type === "warning") problems.push(`[${type}] ${message.text()}`);
      });
      page.on("pageerror", (error) => problems.push(`[pageerror] ${error.message}`));
      // The console says a resource failed but not which: this names it, next to the console's line.
      page.on("response", (response) => {
        if (response.status() >= 400 && response.request().resourceType() !== "document") problems.push(`[http ${response.status()}] ${new URL(response.url()).pathname}`);
      });
      await use();
      expect(problems, "the browser console must stay clean").toEqual([]);
    },
    { auto: true },
  ],
  /** The browser starts each test signed in as an admin. The separate `request` fixture stays anonymous. */
  signedIn: [
    async ({ context }, use) => {
      const response = await context.request.post("/admin/login", { form: { username: "admin", password: "admin" }, maxRedirects: 0 });
      expect(response.status()).toBe(303);
      await use();
    },
    { auto: true },
  ],
});

export { expect };
