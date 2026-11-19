import { test as base, expect } from "@playwright/test";

export const test = base.extend<{ consoleGuard: void; signedIn: void }>({
  /** Every test fails if the page logs a console warning or error, or throws. */
  consoleGuard: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        const type = message.type();
        if (type === "error" || type === "warning") problems.push(`[${type}] ${message.text()}`);
      });
      page.on("pageerror", (error) => problems.push(`[pageerror] ${error.message}`));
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
