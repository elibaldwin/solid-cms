import { describe, expect, test } from "vitest";
import { plural } from "./labels";

describe("lists are named in the plural", () => {
  test("a type's label becomes what a list of it is called", () => {
    expect(["Fragment", "Dish", "Category", "Menu section", "Press mention", "Box", "Day", "Page tags", "Seo metadata", "Address"].map(plural)).toEqual([
      "Fragments",
      "Dishes",
      "Categories",
      "Menu sections",
      "Press mentions",
      "Boxes",
      "Days",
      "Page tags",
      "Seo metadata",
      "Addresses",
    ]);
  });
});
