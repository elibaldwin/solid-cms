import { IMAGE_WIDTHS } from "@cms/core";
import { expect, test } from "vitest";
import { thumbnail } from "./model";

test("SMALL-1: a thumbnail asks only for a width the server makes, whatever width the layout wants", () => {
  const asset = { id: "a", url: "/media/photo.jpg", mime: "image/jpeg", width: 2400, height: 1600, storageKey: "photo.jpg" };
  for (const wanted of [1, 80, 320, 400, 1024, 5000]) {
    const width = Number(new URL(thumbnail(asset, wanted)!, "http://x").searchParams.get("w"));
    expect(IMAGE_WIDTHS).toContain(width);
    expect(width >= Math.min(wanted, IMAGE_WIDTHS.at(-1)!)).toBe(true);
  }
});
