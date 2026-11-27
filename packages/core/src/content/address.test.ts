import { expect, test } from "bun:test";
import { defineConfig, f, type } from "../index";
import { tidyAddress } from "./address";
import { validateEntry } from "./validate";

const site = { hosts: ["example.org", "www.example.org"] };
const tidy = (input: string, rule: Parameters<typeof tidyAddress>[1] = site) => tidyAddress(input, rule);

test("INPUT-7: spaces are trimmed, a bare host gets https://, and another site's address is kept as written", () => {
  expect(tidy("  https://bls.gov/cpi/  ")).toEqual({ ok: true, value: "https://bls.gov/cpi/" });
  expect(tidy("www.bls.gov/cpi")).toEqual({ ok: true, value: "https://www.bls.gov/cpi" });
  expect(tidy("census.gov")).toEqual({ ok: true, value: "https://census.gov" });
  expect(tidy("//cdn.example.net/a.png")).toEqual({ ok: true, value: "https://cdn.example.net/a.png" });
  expect(tidy("mailto:press@example.net")).toEqual({ ok: true, value: "mailto:press@example.net" });
  expect(tidy("#methodology")).toEqual({ ok: true, value: "#methodology" });
  expect(tidy("")).toEqual({ ok: true, value: "" });
});

test("INPUT-7: an address on the site's own hosts is its path, with its query and anchor, a doubled slash made one", () => {
  expect(tidy("https://www.example.org/answers/how-many//people/?x=1#top")).toEqual({ ok: true, value: "/answers/how-many/people?x=1#top" });
  expect(tidy("example.org/data")).toEqual({ ok: true, value: "/data" });
  expect(tidy("https://EXAMPLE.org")).toEqual({ ok: true, value: "/" });
});

test("INPUT-7: the closing slash follows the site's rule: none unless it says always, and never after a file's name", () => {
  expect(tidy("/about/")).toEqual({ ok: true, value: "/about" });
  expect(tidy("/about", { ...site, trailingSlash: "always" })).toEqual({ ok: true, value: "/about/" });
  expect(tidy("/report.pdf", { ...site, trailingSlash: "always" })).toEqual({ ok: true, value: "/report.pdf" });
  expect(tidy("https://bls.gov/cpi/", { ...site, trailingSlash: "never" })).toEqual({ ok: true, value: "https://bls.gov/cpi/" });
});

test("INPUT-7: what can't be read as an address says so", () => {
  for (const unreadable of ["about us", "answers/x", "javascript:alert(1)", "https://", "http://nohost"]) {
    const result = tidy(unreadable);
    expect(result.ok, unreadable).toBe(false);
    expect(result.ok ? "" : result.message, unreadable).toMatch(/^Couldn't/);
  }
});

test("INPUT-1: choices from other fields' entries take any text, and a value no longer offered is kept", () => {
  const category = type("category", { name: f.text(), tags: f.array(f.text()) });
  const post = type("post", { category: f.ref(category, { select: { tags: true } }), tags: f.multiSelectFrom({ refs: ["category"], field: "tags" }), lead: f.selectFrom({ refs: ["category"], field: "tags" }) });
  const config = defineConfig({ types: [category, post] });
  expect(validateEntry(config, "post", { tags: ["Retired tag", "Crime rate"], lead: "Anything" })).toEqual([]);
  expect(validateEntry(config, "post", { tags: ["Twice", "Twice"] })).toEqual([{ path: "tags", message: "holds an option twice" }]);
  // A fixed list still holds only its own.
  const fixed = defineConfig({ types: [type("note", { kinds: f.multiSelect(["a", "b"]) })] });
  expect(validateEntry(fixed, "note", { kinds: ["c"] })).toEqual([{ path: "kinds", message: "holds an option that isn't allowed" }]);
});
