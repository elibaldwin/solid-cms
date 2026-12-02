import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, test } from "vitest";
import { FolderTree } from "./FolderTree";

const tree = { total: 6, unfiled: 0, folders: [{ path: "maps", assets: 1 }, { path: "maps/states", assets: 2 }, { path: "maps/states/west", assets: 3 }, { path: "logos", assets: 0 }] };

test("SMALL-2: a folder opened by hand stays open as the selection moves, and the selected one is always shown and marked", () => {
  const root = document.createElement("div");
  document.body.append(root);
  const [selected, setSelected] = createSignal("");
  const dispose = render(() => <FolderTree tree={tree} selected={selected()} onSelect={setSelected} />, root);
  flush();
  const row = (name: string) => [...root.querySelectorAll<HTMLElement>('[role="treeitem"]')].find((each) => each.querySelector(".cms-tree-label")?.textContent?.trim() === name);
  const expanded = (name: string) => row(name)?.getAttribute("aria-expanded");

  expect(expanded("maps")).toBe("false");
  row("maps")!.querySelector<HTMLElement>(".cms-tree-toggle")!.click();
  flush();
  expect(expanded("maps")).toBe("true");

  // Opening a folder inside it leaves the one opened by hand open, and shows and marks the new one.
  setSelected("maps/states");
  flush();
  expect(expanded("maps")).toBe("true");
  expect(row("states")?.getAttribute("aria-selected")).toBe("true");
  expect(expanded("states")).toBe("true");

  // Back to every asset: what was opened by hand is still open.
  setSelected("");
  flush();
  expect(expanded("maps")).toBe("true");

  // Closed by hand, it stays closed; a selection inside it opens it again.
  row("maps")!.querySelector<HTMLElement>(".cms-tree-toggle")!.click();
  flush();
  expect(expanded("maps")).toBe("false");
  setSelected("maps/states/west");
  flush();
  expect(expanded("maps")).toBe("true");
  expect(expanded("states")).toBe("true");
  expect(row("west")?.getAttribute("aria-selected")).toBe("true");
  dispose();
});
