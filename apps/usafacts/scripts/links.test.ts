import { expect, test } from "bun:test";
import { withScheme } from "../src/links";

test("an agency's address with no scheme is on another site, as live's ensureHttps has it; a path and a full address stay", () => {
  expect(withScheme("www.census.gov/data")).toBe("https://www.census.gov/data");
  expect(withScheme("National, State, and County Housing Unit Totals: 2020-2024")).toBe("https://National, State, and County Housing Unit Totals: 2020-2024");
  expect(withScheme("https://www.bls.gov/")).toBe("https://www.bls.gov/");
  expect(withScheme("/methodology")).toBe("/methodology");
  for (const kept of ["#notes", "mailto:data@example.org", "ftp://ftp.census.gov/x"]) expect(withScheme(kept)).toBe(kept);
});
