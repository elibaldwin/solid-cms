import { expect, test } from "bun:test";
import config from "../../../../cms.config";
import { fillSpotlight } from "../../../../import.config";

const answer = (description: unknown) => ({ "@type": "@builder.io/core:Reference", id: "a1", model: "answer-page", value: { id: "a1", data: { title: "Tides", description } } });

test("SPOT-3: a spotlight takes an answer as its page, and draws the description Builder kept with an answer's reference", () => {
  const page = config.components.get("SpotlightArticle")!.props.page as unknown as { targets: readonly string[] };
  expect(page.targets).toEqual(["article-page", "answer-page"]);
  expect(fillSpotlight({ page: "a1" }, { page: answer(" How high the sea comes. ") })).toEqual({ props: { page: "a1", description: "How high the sea comes." }, filled: ["description"] });
  // The block's own description wins; an article's is read through the reference; an empty copy fills nothing.
  expect(fillSpotlight({ page: "a1", description: "Our words." }, { page: answer("How high the sea comes.") })).toBeUndefined();
  expect(fillSpotlight({ page: "s1" }, { page: { ...answer("A story."), model: "article-page" } })).toBeUndefined();
  expect(fillSpotlight({ page: "a1" }, { page: answer("") })).toBeUndefined();
});
