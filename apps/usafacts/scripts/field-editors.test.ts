import { expect, test } from "bun:test";
import { choicesFromOf, fieldsOf, tidyAddress, type AnyField } from "@cms/core";
import config from "../cms.config";

const fields = (type: string) => config.types.get(type)!.fields;
const props = (component: string) => config.components.get(component)!.props;

test("FIELD-1: every page type's tags are the tags of its categories, stored as slugs as the plugin stored them", () => {
  const expected: Record<string, [string, string[]]> = {
    "answer-page": ["categoryTags", ["category", "secondaryCategory"]],
    "basic-page": ["categoryTags", ["category", "secondaryCategory"]],
    "explanser-page": ["categoryTags", ["category", "secondaryCategory"]],
    "guide-page": ["categoryTags", ["category", "secondaryCategory"]],
    "snapshot-guide-page": ["categoryTags", ["category"]],
    "article-page": ["tags", ["category", "secondaryCategory", "tertiaryCategory"]],
  };
  for (const [type, [name, refs]] of Object.entries(expected)) {
    expect(choicesFromOf(fields(type)[name]!), type).toEqual({ refs, field: "tags", slug: true });
    for (const ref of refs) expect((fields(type)[ref] as AnyField & { target?: string }).target, `${type}.${ref}`).toBe("category");
  }
  expect(fields("category").tags!.kind).toBe("array");
});

test("FIELD-2: an article's audience is one or more of the plugin's audiences, shown by name", () => {
  const audience = fields("article-page").audience! as AnyField & { choices: readonly string[] };
  expect(audience.kind).toBe("multiSelect");
  expect(audience.choices).toEqual(["press-and-media", "tech-and-ai", "gov-partners", "educators"]);
  expect((audience.options as { labels: Record<string, string> }).labels["tech-and-ai"]).toBe("AI and tech");
});

test("FIELD-3 and FIELD-4: a page banner's icon is from the banner icons, narrowed by the theme's color, green taking olive", () => {
  for (const type of ["answer-page", "explanser-page", "article-page"]) {
    const icon = fieldsOf(fields(type).pageBanner!)!.pageBannerIcon!;
    const options = icon.options as { folder: string; narrow: { field: string; words: Record<string, string[]> } };
    expect(options.folder, type).toBe("Illustrated Icons/Page Banner");
    expect(options.narrow.field, type).toBe("pageBannerTheme");
    expect(options.narrow.words.GREEN ?? options.narrow.words.Green, type).toEqual(["green", "olive"]);
  }
});

test("FIELD-5: choosing the page for an answer card or a callout shows each candidate as that card", () => {
  expect((props("Answer Card").answerPage!.options as { preview: unknown }).preview).toEqual({ component: "Answer Card", prop: "answerPage" });
  expect((props("Callout").articlePage!.options as { preview: unknown }).preview).toEqual({ component: "Callout", prop: "articlePage" });
});

test("FIELD-6: every newsletter block's list is one choice among the newsletter configurations, which copies its key", () => {
  const blocks = [...config.components.values()].filter((def) => def.props.emailList);
  expect(blocks.length).toBe(5);
  for (const def of blocks) {
    const list = def.props.emailList!;
    expect((list.options as { pick: unknown }).pick, def.name).toEqual({ ref: "reference", copy: { listKey: "listKey" } });
    expect((fieldsOf(list)!.reference as AnyField & { target: string }).target).toBe("newsletter-configuration");
  }
});

test("FIELD-7: every component's text prop named for a link is tidied as an address, and the site's hosts make it a path", () => {
  const named = /(^|[a-z])(url|link|href)$/i;
  const notLinks = /canonical|^og|share|image|img|thumbnail|logo|icon|src|video|file|asset|embed|remote|json/i;
  const missing = [...config.components.values()].flatMap((def) =>
    Object.entries(def.props).filter(([name, field]) => field.kind === "text" && named.test(name) && !notLinks.test(name) && field.options.address !== true).map(([name]) => `${def.name}.${name}`),
  );
  expect(missing).toEqual([]);
  expect(tidyAddress(" https://www.usafacts.org/answers/how-many-people-live-in-the-us/ ", config.site)).toEqual({ ok: true, value: "/answers/how-many-people-live-in-the-us" });
  expect(tidyAddress("builder.usafacts.org/data/", config.site)).toEqual({ ok: true, value: "/data" });
});
