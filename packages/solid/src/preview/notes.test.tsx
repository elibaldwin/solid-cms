import { defineConfig, f, fragmentType, page, type ResolvedFragment } from "@cms/core";
import { flush } from "solid-js";
import { expect, test } from "vitest";
import { component } from "../component";
import { editable } from "../edit";
import { mountPreview, type PreviewEvent } from "./mountPreview";

// Apart from mountPreview's tests: a preview listens on the document, so one mounted by an earlier test would edit too.
const Text = (props: { body: string }) => <p>{props.body}</p>;
const config = defineConfig({
  types: [fragmentType()],
  pages: [page("landing", { route: "/*path", fields: { body: f.richText() }, allow: ["Text"] })],
  components: [component(Text, { name: "Text", mode: "static", props: { body: f.text({ required: true }) } })],
});
// A note on words as a site draws one, after the rich text it was given.
const PageView = () => (
  <section data-cms-edit={editable("body")}>
    <p>
      The{" "}
      <label class="cms-annotation">
        <span class="cms-annotation-text">tide</span>
        <button type="button" class="cms-annotation-open">
          <i>†</i>
        </button>
      </label>{" "}
      rises
    </p>
  </section>
);
const none = (id: string): ResolvedFragment => ({ id, name: id, stage: "published", blocks: [], params: [], resolved: {} });

test("NOTES-1: a rich text's notes on words stay drawn in the in-place editor, with the site's mark, which can't be typed into", async () => {
  document.body.innerHTML = '<main id="cms-root"></main>';
  // ProseMirror places the caret from a point, which jsdom can't find.
  document.elementFromPoint ??= () => null;
  const bridge = mountPreview({ config, root: document.getElementById("cms-root")!, PageView });
  const events: PreviewEvent[] = [];
  bridge.on((event) => void events.push(event));
  await bridge.load({ type: "landing", fields: { body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "The tide rises" }] }] } }, blocks: [] }, {}, { "region-header": none("region-header"), "region-footer": none("region-footer") });
  flush();
  const section = () => document.querySelector("section")!;
  section().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  await expect.poll(() => events.some((event) => event.type === "rich" && event.editor !== null)).toBe(true);
  await expect.poll(() => section().querySelector(".cms-annotation-text")?.textContent).toBe("tide");
  const mark = section().querySelector(".cms-annotation-open")!;
  expect(mark.localName).toBe("span");
  expect(mark.querySelector("i")?.textContent).toBe("†");
  expect(section().querySelector("label, button")).toBeNull();
  expect(JSON.stringify(events.filter((event) => event.type === "inline"))).not.toContain("annotation");
});
