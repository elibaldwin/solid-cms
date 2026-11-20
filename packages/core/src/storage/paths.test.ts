import { afterAll, beforeAll, expect, test } from "bun:test";
import { isValidationError } from "../content/validate";
import { setup } from "../test/fixture";

let ctx: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.raw.close());

test("SAFE-8: of two saves at once claiming the same path, one wins and the other is refused", async () => {
  const { cms } = ctx;
  for (let round = 0; round < 10; round++) {
    const path = `/race-${round}`;
    const [a, b] = await Promise.allSettled([cms.create("landingPage", { title: "A", path }), cms.create("landingPage", { title: "B", path })]);
    expect([a.status, b.status].toSorted()).toEqual(["fulfilled", "rejected"]);
    const refused = (a.status === "rejected" ? a.reason : (b as PromiseRejectedResult).reason) as unknown;
    expect(isValidationError(refused) && refused.issues).toEqual([{ path: "path", message: "is the address of another page" }]);
  }
  // A save that moves an existing page onto a path being claimed at the same moment loses the same way.
  const one = await cms.create("landingPage", { title: "One", path: "/one" });
  const results = await Promise.allSettled([cms.save(one, { title: "One", path: "/contested" }), cms.create("landingPage", { title: "Two", path: "/contested" })]);
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  const { rows } = await ctx.raw.query("select entry_id from cms_t_landing_page where path = '/contested'");
  expect(rows).toHaveLength(1);
});
