import { expect, test } from "bun:test";
import { call, lit, object, print, raw } from "./print";

test("ONE-4: code is on one line where it fits, and otherwise one entry to a line, two spaces in, with trailing commas", () => {
  const field = (help: string) => call("f.text", lit({ label: "Title", help }));
  expect(print(object([["title", field("Short")], ["20", raw("f.number()")]]))).toBe('{ title: f.text({ label: "Title", help: "Short" }), "20": f.number() }');
  const long = "A help text long enough that the field it is on can't be on one line with it.";
  expect(print(object([["title", field(long)], ["tags", lit(["a", "b"])]]))).toBe(
    `{\n  title: f.text({\n    label: "Title",\n    help: "${long}",\n  }),\n  tags: ["a", "b"],\n}`,
  );
  // Where the arguments before the last don't fit on the first line either, every argument has a line of its own.
  const many = Array.from({ length: 10 }, (_, n) => `choice${n}`);
  expect(print(call("f.select", lit(many), lit({ label: "Choice" })))).toBe(
    `f.select(\n  [${many.map((each) => `"${each}"`).join(", ")}],\n  { label: "Choice" },\n)`,
  );
  expect(print(object([["a", lit(1)]], true))).toBe("{\n  a: 1,\n}");
});
