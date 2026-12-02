import { expect, test } from "bun:test";
import { offered } from "@cms/core";
import { CSS_GG_ICONS } from "@cms/import-builder";
import * as lucide from "@cms/ui/icons";
import config from "../cms.config";
import { builderIconNames } from "../src/schema/icons";

const groups = config.editor.insert ?? [];
const LIVE = ["Charts", "Layout", "Navigation", "Content", "Newsletter"];
const TWELVE = ["AnchorScrollButton", "Answer Card", "ModalTriggerButton", "DatePicker", "Interactive Inflation Calculator", "ManualRelatedCards", "PCMEntry", "GeoBasedRelatedPages", "SwooshyHeader", "VideoPlayerCTA", "VideoPlayerModal", "AnalyticsVideo"];
const offeredIn = (type: string, names: readonly string[] = [...config.components.keys()]) => names.filter((name) => offered(config, name, type));
const group = (name: string) => groups.find((each) => each.name === name)?.components ?? [];

test("INSERT-1 and OFFER-2: the live menu's groups come first in its order, then Builder's Custom components and Raw HTML, and nothing else", () => {
  expect(groups.map((each) => each.name)).toEqual([...LIVE, "Custom components", "Code"]);
  expect(group("Charts").slice(0, 4)).toEqual(["Datawrapper", "Flourish", "FlourishLive", "Flourish Embed"]);
  expect(group("Content").slice(0, 2)).toEqual(["RichText", "UpdatedDate"]);
  expect(group("Code")).toEqual(["RawHtml"]);
  // On a basic page, Custom components holds the twelve Builder shows there, in Builder's names ignoring case and spaces.
  expect(offeredIn("basic-page", group("Custom components"))).toEqual(TWELVE);
  // What a component declares agrees with where it is offered.
  for (const each of groups) for (const name of each.components ?? []) if (name !== "RawHtml") expect([name, config.components.get(name)!.group]).toEqual([name, each.name]);
});

test("OFFER-2: a component Builder limits to some models is offered on those page types only, and one in no group nowhere", () => {
  expect(offeredIn("article-page", ["ContactForm", "ContactFormArticle", "TrustModule", "TrustModuleArticle", "ArticleNewsletterAsk", "BasicPageNewsletterAsk"])).toEqual(["ContactFormArticle", "TrustModuleArticle", "ArticleNewsletterAsk"]);
  expect(offeredIn("basic-page", ["ContactForm", "ContactFormArticle", "TrustModule", "TrustModuleArticle", "ArticleNewsletterAsk", "BasicPageNewsletterAsk"])).toEqual(["ContactForm", "TrustModule", "BasicPageNewsletterAsk"]);
  expect(offeredIn("fragment", ["ContactForm", "ContactFormArticle", "UpdatedDate"])).toEqual(["ContactForm", "ContactFormArticle", "UpdatedDate"]);
  const listed = new Set(groups.flatMap((each) => each.components ?? []));
  const types = [...config.pages.keys(), "fragment"];
  const never = [...config.components.keys()].filter((name) => types.every((type) => !offered(config, name, type)));
  expect(never).toContain("InlineNewsletter");
  expect(never).toContain("Core:Button");
  expect(never).toContain("Form:Form");
  expect(never).toContain("Counter");
  expect([...config.components.keys()].filter((name) => name !== "Fragment" && !listed.has(name) && !never.includes(name))).toEqual([]);
});

test("OFFER-3: the site header and footer are never offered inside a page or a fragment", () => {
  for (const type of [...config.pages.keys(), "fragment"]) expect(offeredIn(type, ["SiteHeader", "SiteFooter"])).toEqual([]);
  expect(config.components.has("SiteHeader") && config.components.has("SiteFooter")).toBe(true);
});

test("INSERT-4: the live menu's groups and Custom components start open; Newsletter starts folded, as in Builder", () => {
  expect(Object.fromEntries(groups.map((each) => [each.name, each.folded ?? false]))).toEqual({ Charts: false, Layout: false, Navigation: false, Content: false, Newsletter: true, "Custom components": false, Code: false });
});

test("INSERT-2: every css.gg name maps to an icon the editor's set has, and each component has the one for the name live gave it", () => {
  const icons = lucide as unknown as Record<string, unknown>;
  expect(Object.entries(CSS_GG_ICONS).filter(([, name]) => !icons[name])).toEqual([]);
  expect(Object.keys(builderIconNames)).toHaveLength(110);
  for (const [component, name] of Object.entries(builderIconNames)) expect([component, config.components.get(component)?.icon as unknown]).toEqual([component, icons[CSS_GG_ICONS[name]!]]);
});
