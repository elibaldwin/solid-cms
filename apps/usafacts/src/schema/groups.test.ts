import { expect, test } from "bun:test";
import config from "../../cms.config";

test("GROUP-3: usafacts' types are grouped by what refers to what", () => {
  const order = config.editor.typeGroups ?? [];
  expect(order).toEqual(["Answer data", "Editorial", "Video", "Calculator data", "Site"]);
  const groups = Object.fromEntries(order.map((name) => [name, [...config.types.values()].filter((def) => def.group === name).map((def) => def.name).sort()]));
  expect(groups).toEqual({
    "Answer data": ["agency", "dataset", "geo-location", "question", "source"],
    Editorial: ["authors-list", "document", "featured-content"],
    Video: ["interactive-video-configuration", "video-annotation"],
    "Calculator data": ["gold-cpi-table", "item-cpi-table"],
    Site: ["category", "newsletter-configuration", "search-examples", "theme-color"],
  });
});

test("SMALL-12: the explainer page type is called Explainer page, and keeps Builder's name", () => {
  expect(config.pages.get("explanser-page")?.label).toBe("Explainer page");
  expect(config.types.get("explanser-page")?.label).toBe("Explainer page");
});
