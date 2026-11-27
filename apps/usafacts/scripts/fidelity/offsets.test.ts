import { expect, test } from "bun:test";
import type { Collected } from "./collect";
import { offsetsInParent } from "./offsets";

const block = (id: string, parent: number | null, box: [number, number, number, number], name: string | null = null) =>
  ({ id, name, parent, part: null, box, ground: { bg: "", border: "", radius: "", shadow: "" }, flow: { display: "block", direction: "row", columns: 0, gap: "0px" } }) as Collected["blocks"][number];
const page = (blocks: Collected["blocks"]) => ({ blocks }) as unknown as Collected;

test("MATCH-9: a block placed lower in its parent than live's is listed where the shift starts, not for each sibling it pushes", () => {
  const live = page([block("p", null, [0, 100, 500, 400]), block("a", 0, [0, 100, 500, 50]), block("b", 0, [0, 150, 500, 50]), block("c", 0, [0, 200, 500, 50])]);
  const here = page([block("p", null, [0, 300, 500, 400], "Box"), block("a", 0, [0, 300, 500, 70], "RichText"), block("b", 0, [0, 370, 500, 50], "Image"), block("c", 0, [0, 420, 500, 50], "Button")]);
  expect(offsetsInParent(live, here, new Map())).toEqual([{ component: "Image", parent: "Box", top: 20, left: 0, after: "RichText" }]);
});

test("FID-20: the blocks at the top of the page are read against the first of them, so a block with no shared parent is listed too", () => {
  const live = page([block("a", null, [0, 300, 500, 100]), block("q", null, [0, 480, 500, 100]), block("b", null, [0, 660, 500, 100])]);
  const here = page([block("a", null, [0, 320, 500, 100], "RichText"), block("q", null, [0, 420, 500, 100], "HighlightQuote"), block("b", null, [0, 600, 500, 100], "RichText")]);
  expect(offsetsInParent(live, here, new Map())).toEqual([{ component: "HighlightQuote", parent: "page", top: -80, left: 0, after: "RichText" }]);
});

test("MATCH-9: the parent is the nearest block above that both sides have, so a wrapper only one side draws doesn't count", () => {
  const live = page([block("p", null, [0, 0, 500, 400]), block("w", 0, [10, 10, 480, 380]), block("a", 1, [30, 30, 100, 50])]);
  const here = page([block("p", null, [0, 0, 500, 400], "Box"), block("a", 0, [30, 30, 100, 50], "Card")]);
  expect(offsetsInParent(live, here, new Map())).toEqual([]);
});
