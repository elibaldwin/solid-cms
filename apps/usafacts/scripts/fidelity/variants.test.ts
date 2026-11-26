import { expect, test } from "bun:test";
import { lookOf } from "./variants";

test("MATCH-5: a block's look is its variant and the look props it sets, in one order", () => {
  expect(lookOf({ props: { variant: "Tall", title: "x", size: "Small" } })).toBe("size=Small, variant=Tall");
  expect(lookOf({ props: { title: "x" } })).toBeUndefined();
  expect(lookOf({ props: {}, variant: "outline" })).toBe("variant=outline");
});
