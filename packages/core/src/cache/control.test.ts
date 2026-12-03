import { describe, expect, test } from "bun:test";
import { codePage } from "../schema/code-pages";
import { ConfigError, page } from "../schema/config";
import { defineConfig } from "../config/define";
import { seconds } from "../schema/lifetimes";
import { cacheControl } from "./control";

const config = (cache?: object) =>
  defineConfig({
    ...(cache ? { cache } : {}),
    pages: [
      page("story", { route: "/stories/:slug", allow: [], cache: { cdn: "1h", staleWhileRevalidate: "1d" } }),
      page("about", { route: "/*path", allow: [] }),
    ],
    codePages: [codePage("search", { label: "Search", address: "/search", head: () => ({ title: "Search" }), cache: { browser: 30 } })],
  });
const header = (built: ReturnType<typeof config>, type: string) => cacheControl(built.cache.site, built.cache.byType.get(type));

describe("FRESH-1: how long a page may be kept", () => {
  test("a page of a type with values carries them, over the site's; one of a type without carries the site's", () => {
    const built = config({ cdn: "5m", staleIfError: "1d" });
    expect(header(built, "story")).toBe("max-age=0, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400");
    expect(header(built, "about")).toBe("max-age=0, s-maxage=300, stale-if-error=86400");
    expect(header(built, "search")).toBe("max-age=30, s-maxage=300, stale-if-error=86400");
  });

  test("with nothing set there is no header; a type's own values still count (CACHE-4)", () => {
    const built = config();
    expect(header(built, "about")).toBeUndefined();
    expect(header(built, "story")).toBe("max-age=0, s-maxage=3600, stale-while-revalidate=86400");
  });

  test("durations are seconds or a number with s, m, h or d; anything else is refused by name", () => {
    expect([seconds(90, "x"), seconds("90s", "x"), seconds("30m", "x"), seconds("1h", "x"), seconds("1.5d", "x")]).toEqual([90, 90, 1800, 3600, 129600]);
    expect(() => config({ cdn: "an hour" })).toThrow(ConfigError);
    expect(() => config({ cdn: "an hour" })).toThrow(/The site's cache's cdn is "an hour"/);
    expect(() => config({ browser: -1 })).toThrow(ConfigError);
  });
});
