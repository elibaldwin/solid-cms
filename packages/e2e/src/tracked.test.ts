import { expect, test } from "bun:test";
import { forbidden, trackedProblems } from "../../../scripts/tracked";

test("BASE-3: the licensed fonts, anything named for them and an environment file are never tracked", async () => {
  expect(forbidden("apps/usafacts/.data/fonts/Brand-Regular.woff2")).toContain("font");
  expect(forbidden("apps/usafacts/public/fonts/brand.ttf")).toContain("font");
  expect(forbidden("docs/notes/aeonik-mono.css")).toContain("Aeonik");
  expect(forbidden("apps/usafacts/.env")).toContain("environment");
  expect(forbidden("apps/demo-news/.env.local")).toContain("environment");
  // The demos' own open-licensed fonts, and an example environment file, may be.
  expect(forbidden("apps/demo-news/public/fonts/source-serif.woff2")).toBeUndefined();
  expect(forbidden("apps/usafacts/.env.example")).toBeUndefined();
  expect(await trackedProblems()).toEqual([]);
});
