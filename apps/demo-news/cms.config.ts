import { starterBlocks } from "@cms/blocks";
import { defineConfig, f, fragmentType, page, region, type, type AccessRule, type TemplateBlock } from "@cms/core";
import { seo } from "@cms/seo";
import { component, deferred } from "@cms/solid";
import { tokens } from "./src/design/tokens";
import { islands } from "./src/islands";

// The Harbor Ledger: a local paper. Articles, sections, authors and tags are all pages, each at an address of its
// own, so a link to any of them in text is a link like any other, and each can be referenced and listed.

const name = f.text({ label: "Name", required: true });
const fragment = fragmentType();

/** What a story looks like wherever it is listed. */
const teaser = { title: true, dek: true, path: true, publishedAt: true, hero: true, section: { title: true, path: true } } as const;

const section = page("section", {
  label: "Section",
  route: "/:slug",
  fields: { title: name, description: f.text({ label: "What it covers" }) },
  allow: ["SectionFront", "StoryList", "LeadStory", "Columns", "Stack", "Box", "Heading", "Text", "Divider", "Fragment", "Newsletter"],
  templates: [{ name: "front", label: "Section front", description: "Every story in the section, newest first, a page at a time.", blocks: [{ type: "SectionFront" }] }],
});
const author = page("author", {
  label: "Author",
  route: "/authors/:slug",
  fields: { title: name, role: f.text(), bio: f.text({ label: "Biography" }), photo: f.asset({ accept: "image/*" }) },
  allow: ["AuthorArchive", "Text", "Divider"],
  templates: [{ name: "author", label: "Author page", description: "Their stories, newest first.", blocks: [{ type: "AuthorArchive" }] }],
});
const tag = page("tag", {
  label: "Tag",
  route: "/tags/:slug",
  fields: { title: name, description: f.text() },
  allow: ["TagArchive", "Text"],
  templates: [{ name: "tag", label: "Tag archive", description: "Every story with this tag.", blocks: [{ type: "TagArchive" }] }],
});
const articleBlocks: TemplateBlock[] = [{ type: "ShareMenu" }, { type: "LinkedFrom" }];
const article = page("article", {
  label: "Article",
  route: "/:section/:slug",
  fields: {
    title: f.text({ label: "Headline", required: true }),
    dek: f.text({ label: "Dek", help: "The line under the headline: what the story adds, in a sentence." }),
    section: f.ref(section, { required: true, select: { title: true, path: true } }),
    authors: f.refs(author, { label: "Byline", required: true, min: 1, select: { title: true, path: true, role: true, bio: true, photo: true } }),
    publishedAt: f.datetime({ label: "Published", required: true }),
    updateNote: f.text({ label: "Update or correction", help: "Shown above the story, when there is one." }),
    hero: f.asset({ label: "Photo", accept: "image/*" }),
    heroCaption: f.text({ label: "Caption" }),
    body: f.richText({ required: true, embeds: ["PullQuote", "Factbox"] }),
    tags: f.refs(tag, { select: { title: true, path: true } }),
    related: f.refs("article", { label: "Related stories", max: 4, select: teaser }),
  },
  allow: ["ShareMenu", "LinkedFrom", "Newsletter", "Factbox", "Divider"],
  // A story changes little once it is out: a CDN keeps it an hour, and serves it a day longer while it fetches a new one.
  cache: { cdn: "1h", staleWhileRevalidate: "1d" },
  templates: [{ name: "story", label: "Story", description: "With the share menu and what links to it.", blocks: articleBlocks }],
});

const lead = component(deferred(() => import("./src/components/LeadStory")), {
  name: "LeadStory",
  label: "Lead story",
  mode: "static",
  group: "Stories",
  props: {
    story: f.ref(article, { required: true, select: { ...teaser, heroCaption: true, authors: { title: true } } }),
    layout: f.select(["wide", "stacked"], { default: "wide" }),
  },
});
const storyList = component(deferred(() => import("./src/components/StoryList")), {
  name: "StoryList",
  label: "Story list",
  mode: "static",
  group: "Stories",
  props: { heading: f.text(), stories: f.refs(article, { label: "Stories", min: 1, select: teaser }), look: f.select(["list", "cards", "numbered"], { default: "list" }) },
});
const latest = component(deferred(() => import("./src/components/Latest")), {
  name: "Latest",
  label: "Latest stories",
  mode: "static",
  group: "Stories",
  props: {
    heading: f.text({ default: "Latest" }),
    count: f.number({ label: "How many", default: 8 }),
    stories: f.query(article, { select: teaser, orderBy: { publishedAt: "desc" }, limit: { prop: "count", default: 8, max: 30 } }),
  },
});
const sectionStories = component(deferred(() => import("./src/components/SectionStories")), {
  name: "SectionStories",
  label: "Stories from a section",
  mode: "static",
  group: "Stories",
  props: {
    section: f.ref(section, { required: true, select: { title: true, path: true } }),
    count: f.number({ label: "How many", default: 4 }),
    stories: f.query(article, { select: teaser, where: { section: { prop: "section" } }, orderBy: { publishedAt: "desc" }, limit: { prop: "count", default: 4, max: 12 } }),
  },
});
const archive = (componentName: string, label: string, where: Record<string, unknown>) =>
  component(deferred(() => import("./src/components/Archive")), {
    name: componentName,
    label,
    mode: "static",
    group: "Archives",
    props: {
      heading: f.text(),
      stories: f.query(article, { select: { ...teaser, authors: { title: true } }, where: where as never, orderBy: { publishedAt: "desc" }, limit: 12, page: { url: "page" } }),
    },
  });
const sectionFront = archive("SectionFront", "Section front", { section: { page: "id" } });
const authorArchive = archive("AuthorArchive", "Author's stories", { authors: { has: { page: "id" } } });
const tagArchive = archive("TagArchive", "Tag archive", { tags: { has: { page: "id" } } });
const search = component(deferred(() => import("./src/components/Search")), {
  name: "Search",
  mode: "static",
  group: "Archives",
  props: {
    stories: f.query(article, { select: teaser, search: { url: "q" }, orderBy: { publishedAt: "desc" }, limit: 12, page: { url: "page" } }),
  },
});
const linkedFrom = component(deferred(() => import("./src/components/LinkedFrom")), {
  name: "LinkedFrom",
  label: "Linked from",
  mode: "static",
  group: "Stories",
  props: {
    heading: f.text({ default: "Stories that follow this one" }),
    stories: f.query(article, { select: teaser, where: { related: { has: { page: "id" } } }, orderBy: { publishedAt: "desc" }, limit: 6 }),
  },
});
const pullQuote = component(deferred(() => import("./src/components/PullQuote")), {
  name: "PullQuote",
  label: "Pull quote",
  mode: "static",
  group: "Stories",
  props: { quote: f.text({ required: true }), by: f.text({ label: "Said by" }) },
});
const factbox = component(deferred(() => import("./src/components/Factbox")), {
  name: "Factbox",
  mode: "static",
  group: "Stories",
  props: { title: f.text({ required: true }), facts: f.array(f.text({ required: true }), { default: [] }) },
});
const breaking = component(islands.BreakingBanner, {
  name: "BreakingBanner",
  label: "Breaking news",
  mode: "interactive",
  group: "Site",
  props: { label: f.text({ default: "Breaking" }), message: f.text({ required: true }), to: f.link() },
});
const newsletter = component(islands.Newsletter, {
  name: "Newsletter",
  label: "Newsletter sign-up",
  mode: "interactive",
  group: "Site",
  props: { heading: f.text({ default: "The Ledger in your inbox" }), blurb: f.text({ default: "The week's stories from Wrenmouth, every Thursday morning." }) },
});
const share = component(islands.ShareMenu, {
  name: "ShareMenu",
  label: "Share menu",
  mode: "interactive",
  group: "Stories",
  props: { label: f.text({ default: "Share this story" }) },
});

// The header and footer: one component each, with fields of their own, drawn on every page (REGION-1).
const link = { label: f.text({ required: true }), to: f.link({ required: true }) };
const header = component(islands.Header, {
  name: "Header",
  label: "Site header",
  mode: "interactive",
  group: "Site",
  props: {
    tagline: f.text({ default: "Wrenmouth's newspaper since 1871" }),
    links: f.array(f.object(link), { label: "Sections", help: "The bar under the masthead, and the menu on a phone.", default: [] }),
    schemeSwitch: f.boolean({ label: "Show the light and dark switch", default: true }),
  },
});
const footer = component(deferred(() => import("./src/components/Footer")), {
  name: "Footer",
  label: "Site footer",
  mode: "static",
  group: "Site",
  props: {
    groups: f.array(f.object({ heading: f.text({ required: true }), to: f.link(), links: f.array(f.object(link), { default: [] }) }), { label: "Columns of links", default: [] }),
    note: f.multiline({ label: "Note" }),
  },
});

const starter = starterBlocks();
const generic = [starter.Box, starter.Stack, starter.Columns, starter.Spacer, starter.Divider, starter.Heading, starter.Text, starter.Image, starter.Button, starter.Embed, starter.Form];
const own = [lead, storyList, latest, sectionStories, sectionFront, authorArchive, tagArchive, search, linkedFrom, pullQuote, factbox, breaking, newsletter, share];

const signedIn: AccessRule = ({ user }) => user !== null;
const admin: AccessRule = ({ user }) => user?.role === "admin";

export default defineConfig({
  // Search-engine fields on every page type, read by the page's head and the sitemap.
  plugins: [seo()],
  // A CDN keeps any page five minutes, and a day while the site is failing (FRESH-1).
  cache: { cdn: "5m", staleIfError: "1d" },
  tokens,
  // The header and footer are layout regions, each one component, edited from any page (REGION-1).
  layout: { regions: { header: region({ label: "Site header", component: header }), footer: region({ label: "Site footer", component: footer }) } },
  editor: {
    theme: { productName: "Harbor Ledger", logo: "/brand/mark.svg", accent: { light: "#0d5878", dark: "#7cc4e2" } },
    // A reader can pick a scheme (SITE-4): the tokens follow this attribute, and the editor's preview sets it.
    colorScheme: { attribute: "data-scheme" },
  },
  access: { "*": { create: signedIn, update: signedIn, publish: admin } },
  types: [fragment, type("siteSettings", { siteName: f.text({ required: true }) }, { singleton: true })],
  components: [...own, ...generic, header, footer],
  pages: [
    page("homepage", {
      label: "Front page",
      route: "/",
      fields: { title: f.text({ required: true }) },
      allow: [...own.map((def) => def.name), ...generic.map((def) => def.name)],
    }),
    section,
    article,
    author,
    tag,
    page("landing", {
      label: "Page",
      route: "/*path",
      fields: { title: f.text({ required: true }) },
      allow: [...own.map((def) => def.name), ...generic.map((def) => def.name)],
    }),
  ],
});
