import { expect, test } from "bun:test";
import { coverage, type StoredPage } from "./coverage-count";

const page = (id: string, components: string[], fragments: string[] = []): StoredPage => ({ id, path: `/${id}`, components, fragments });

test("COVER-1: a page is fully drawn only when nothing in it, its fragments followed, is undrawn", () => {
  const fragments = new Map([
    ["outer", page("outer", ["Box"], ["inner"])],
    ["inner", page("inner", ["Quiz"])],
    ["loop", page("loop", ["Box"], ["loop"])],
  ]);
  const undrawn = (name: string) => ["Quiz", "Chart"].includes(name);
  const result = coverage(
    [page("a", ["Box", "doc", "paragraph"]), page("b", ["Box", "Chart"]), page("c", ["Box"], ["outer"]), page("d", ["Chart", "Quiz"]), page("e", [], ["loop"])],
    fragments,
    undrawn,
  );
  expect(result.pages).toBe(5);
  expect(result.drawn).toBe(2);
  expect(result.blockers).toEqual([
    { name: "Chart", pages: 2, only: 1, example: "/b" },
    { name: "Quiz", pages: 2, only: 1, example: "/c" },
  ]);
});
