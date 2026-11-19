import { render } from "@solidjs/web";
import { createSignal, createStore, flush } from "solid-js";
import { expect, test } from "vitest";

test("a signal write reaches the DOM on flush without replacing the node", () => {
  const root = document.createElement("div");
  let setCount!: (value: number) => void;
  const dispose = render(() => {
    const [count, set] = createSignal(0);
    setCount = set;
    return <p>count {count()}</p>;
  }, root);
  const p = root.querySelector("p");

  setCount(1);
  expect(p?.textContent).toBe("count 0");
  flush();
  expect(root.querySelector("p")).toBe(p);
  expect(p?.textContent).toBe("count 1");
  dispose();
});

test("a store draft write updates only the node that reads it", () => {
  const root = document.createElement("div");
  const [doc, setDoc] = createStore({ blocks: [{ text: "a" }, { text: "b" }] });
  const dispose = render(
    () => (
      <ul>
        <li>{doc.blocks[0]?.text}</li>
        <li>{doc.blocks[1]?.text}</li>
      </ul>
    ),
    root,
  );
  const [first, second] = root.querySelectorAll("li");

  setDoc((draft) => {
    draft.blocks[1]!.text = "c";
  });
  flush();
  const after = root.querySelectorAll("li");
  expect(after[0]).toBe(first);
  expect(after[1]).toBe(second);
  expect(second?.textContent).toBe("c");
  dispose();
});
