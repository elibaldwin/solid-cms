import { describe, expect, test } from "bun:test";
import { defineConfig } from "../config/define";
import { f } from "./fields";
import { decodeFilter, encodeFilter, listColumns, type Filter } from "./filter";
import { type } from "./types";

const config = defineConfig({
  types: [type("tool", { name: f.text(), price: f.number(), inStock: f.boolean(), madeOn: f.date(), size: f.select(["s", "m"]), body: f.richText() })],
  components: [],
  pages: [],
});
const columns = listColumns(config, ["tool"]);

describe("the view in the address", () => {
  test("FILTER-1: a type's columns are its fields of a kind that can be compared, and what every entry has", () => {
    expect(columns.map((column) => [column.name, column.kind])).toEqual([
      ["name", "text"],
      ["price", "number"],
      ["inStock", "boolean"],
      ["madeOn", "date"],
      ["size", "choice"],
      ["$status", "choice"],
      ["$updatedAt", "date"],
      ["$publishedAt", "date"],
      ["$uses", "relation"],
      ["$usedBy", "relation"],
    ]);
  });

  test("URL-3: a simple filter reads in the address, and comes back the same", () => {
    const filter: Filter = {
      match: "any",
      items: [
        { column: "name", op: "contains", value: "mug, (big); 100%" },
        { column: "price", op: "between", value: 10, to: 20 },
        { match: "all", items: [{ column: "$status", op: "anyOf", value: ["draft", "changed"] }, { column: "inStock", op: "is", value: false }, { column: "madeOn", op: "empty" }] },
      ],
    };
    const encoded = encodeFilter(filter);
    expect(encoded).toEqual({ f: ["name.contains:mug%2C %28big%29%3B 100%25", "price.between:10..20", "all($status.anyOf:draft,changed;inStock.is:false;madeOn.empty)"], match: "any" });
    expect(new URLSearchParams([["f", "size.anyOf:s"], ["f", "name.startsWith:Ham"]]).toString()).toBe("f=size.anyOf%3As&f=name.startsWith%3AHam");
    expect(decodeFilter(columns, encoded.f, encoded.match)).toEqual({ filter, dropped: [] });
  });

  test("WORDS-2: an address with the two-step reference filter reads without it, and says so", () => {
    expect(decodeFilter(columns, ["$usesThrough.anyOf:mug", "name.is:Hammer"], null)).toEqual({ filter: { match: "all", items: [{ column: "name", op: "is", value: "Hammer" }] }, dropped: ["$usesThrough anyOf mug"] });
  });

  test("URL-3: a part that can't be read is left out, and named", () => {
    const { filter, dropped } = decodeFilter(columns, ["name.is:Hammer", "weight.after:3", "price.after:lots", "nonsense", "size.anyOf:xl"], null);
    expect(filter).toEqual({ match: "all", items: [{ column: "name", op: "is", value: "Hammer" }] });
    expect(dropped).toEqual(["nonsense", "weight after 3", "price after NaN", "size anyOf xl"]);
  });
});
