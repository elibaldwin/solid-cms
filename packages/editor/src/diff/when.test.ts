import { expect, test } from "vitest";
import { whenText } from "./when";

// The package's tests run in New York's time (its test script). Between the day and the time, ICU's CLDR version
// puts "at" (macOS) or a comma (Linux).
test("TZ-1: Review changes writes a time in the reader's own time, and a picked day as its day", () => {
  expect(whenText("2024-11-22T20:08:00.000Z", "datetime", "America/Los_Angeles")).toMatch(/^Nov 22, 2024(,| at) 3:08 PM$/);
  // Midnight in the site's zone is a picked day: the day, whatever the reader's zone.
  expect(whenText("2026-11-25T08:00:00+00:00", "datetime", "America/Los_Angeles")).toBe("Nov 25, 2026");
  expect(whenText("2025-04-03", "date", "America/Los_Angeles")).toBe("Apr 3, 2025");
  expect(whenText("", "datetime", "America/Los_Angeles")).toBe("");
});
