import { test as base, expect } from "@playwright/test";

/** Every test fails if the page logs a console warning or error, or throws. */
export const test = base.extend<{ consoleGuard: void }>({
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
});

export { expect };
