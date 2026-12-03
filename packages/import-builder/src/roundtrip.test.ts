import { expect, test } from "bun:test";
import { same } from "./roundtrip";

test("TEST-5: a time read back from storage is the source's instant in any written form; a day is the instant's day", () => {
  const at = Date.UTC(2022, 1, 8, 22, 13, 6, 424);
  const palette = new Map<string, string>();
  expect(same(at, "2022-02-08T22:13:06.424+00:00", palette)).toBe(true);
  expect(same(at, "2022-02-08T22:13:06.424Z", palette)).toBe(true);
  expect(same(at, "2022-02-08", palette)).toBe(true);
  expect(same(at, "2022-02-08T22:13:07.000+00:00", palette)).toBe(false);
  expect(same(at, "2022-02-09", palette)).toBe(false);
});
