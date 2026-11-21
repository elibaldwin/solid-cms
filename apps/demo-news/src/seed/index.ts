import { regionBlock, regionFragmentId } from "@cms/core";
import type { Block, RichTextDoc, RichTextNode } from "@cms/core";
import type { AssetLibrary } from "@cms/core/assets";
import type { Cms } from "@cms/core/server";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { ArticleSeed } from "./types";
import { articles, authors, photoAlt, photoCredits, photoPools, sections, tags } from "./world";


export const articleId = (section: string, slug: string) => `article-${section}-${slug}`;
/** DEMO-NEWS-5: an update to a story, written ahead and scheduled to publish itself two days after the seed. */
export const SCHEDULED_UPDATE = {
  section: "news",
  slug: "sound-road-overnight-resurfacing",
  note: "Updated with the highways team's confirmation of the dates.",
  paragraph: "The highways team confirmed on Thursday that the first closure will be on the Monday night, with a diversion through Carrow village signed from both ends.",
};
export const sectionId = (slug: string) => `section-${slug}`;
const pageLink = (ref: string) => ({ type: "internal" as const, ref });

/**
 * The header and footer: one component each, with their links in their own fields (REGION-5). Migration 0010 gives
 * a database seeded before them the same.
 */
export function layout(): { header: Block; footer: Block } {
  const sectionItems = sections.map((section) => ({ label: section.name, to: pageLink(sectionId(section.slug)) }));
  return {
    header: regionBlock({ name: "header", component: "Header" }, { tagline: "Wrenmouth's newspaper since 1871", links: [...sectionItems, { label: "Search", to: pageLink("page-search") }], schemeSwitch: true }),
    footer: regionBlock(
      { name: "footer", component: "Footer" },
      {
        groups: [
          { heading: "Sections", to: pageLink("page-home"), links: sectionItems },
          {
            heading: "The Ledger",
            to: pageLink("page-about"),
            links: [
              { label: "About us", to: pageLink("page-about") },
              { label: "Send us a tip", to: pageLink("page-tips") },
              { label: "Search", to: pageLink("page-search") },
              { label: "RSS feed", to: { type: "external", url: "/feed.xml" } },
            ],
          },
        ],
        note: "The Harbor Ledger is published in Wrenmouth every Thursday, and online every day. Wrenmouth, its people and this paper are fictional: this is a demonstration site.",
      },
    ),
  };
}
export const authorId = (slug: string) => `author-${slug}`;
export const tagId = (slug: string) => `tag-${slug}`;
const photoId = (name: string) => `photo-${name}`;

/** A paragraph's text as rich text: [[slug|words]] becomes a link to that story. */
function paragraph(section: string, text: string): RichTextNode {
  const content: RichTextNode[] = [];
  let at = 0;
  for (const match of text.matchAll(/\[\[([^|\]]+)\|([^\]]+)\]\]/g)) {
    if (match.index > at) content.push({ type: "text", text: text.slice(at, match.index) });
    content.push({ type: "text", text: match[2]!, marks: [{ type: "link", attrs: { ref: articleId(section, match[1]!) } }] });
    at = match.index + match[0].length;
  }
  if (at < text.length) content.push({ type: "text", text: text.slice(at) });
  return { type: "paragraph", content };
}

/** The story's text; links and the pull quote only once `full`, since what they point at may not exist yet. */
function body(section: string, story: ArticleSeed, full: boolean): RichTextDoc {
  const nodes = story.body.map((text) => (full ? paragraph(section, text) : { type: "paragraph", content: [{ type: "text", text: text.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, "$1") }] }));
  if (full && story.quote) nodes.splice(Math.min(2, nodes.length), 0, { type: "embed", attrs: { block: { id: "quote", type: "PullQuote", props: { quote: story.quote.text, by: story.quote.by } } } });
  return { type: "doc", content: nodes };
}

let blockCount = 0;
const block = (type: string, props: Block["props"] = {}, slots?: Block["slots"]): Block => ({ id: `n${(blockCount++).toString(36)}`, type, props, ...(slots ? { slots } : {}) });
const link = (ref: string) => ({ type: "internal" as const, ref });

/**
 * The Harbor Ledger's content: eight sections, twenty people, 152 stories, the pages around them, and the front
 * page as an editor would compose it. Ids are fixed, so a fresh seed always renders the same.
 */
export async function seedNews(cms: Cms, assets: AssetLibrary): Promise<void> {
  blockCount = 0;
  const put = async (type: string, id: string, data: Record<string, unknown>) => {
    await cms.create(type, data, { id });
    await cms.publish(id);
  };

  const photos = fileURLToPath(new URL("../../assets/photos/", import.meta.url));
  for (const name of (await readdir(photos)).filter((file) => file.endsWith(".jpg")).sort()) {
    const key = name.replace(/\.jpg$/, "");
    await assets.upload({ name, data: new Uint8Array(await readFile(photos + name)) }, { id: photoId(key), folder: "Photos", alt: photoAlt[key] ?? "" });
    await assets.update(photoId(key), { credit: photoCredits[key], license: "CC0 1.0" });
  }

  for (const section of sections) {
    await put("section", sectionId(section.slug), { title: section.name, path: `/${section.slug}`, description: section.about, blocks: [block("SectionFront")] });
  }
  for (const author of authors) {
    await put("author", authorId(author.slug), { title: author.name, path: `/authors/${author.slug}`, role: author.role, bio: author.bio, blocks: [block("AuthorArchive", { heading: `Stories by ${author.name}` })] });
  }
  for (const tag of tags) {
    await put("tag", tagId(tag.slug), { title: tag.name, path: `/tags/${tag.slug}`, blocks: [block("TagArchive")] });
  }

  // Every story first as plain text, then again with its links, related stories and pull quote: a link or a
  // reference to a story that isn't published can't be published itself.
  const data = (section: string, story: ArticleSeed, index: number, full: boolean) => {
    const pool = photoPools[section] ?? [];
    const photo = story.body.length > 2 && pool.length > 0 ? pool[index % pool.length] : undefined;
    return {
      title: story.title,
      path: `/${section}/${story.slug}`,
      dek: story.dek,
      section: sectionId(section),
      authors: story.authors.map(authorId),
      publishedAt: new Date(`${story.date}:00Z`).toISOString(),
      ...(story.updateNote ? { updateNote: story.updateNote } : {}),
      ...(photo ? { hero: photoId(photo), heroCaption: `File photo. ${photoCredits[photo] ?? ""}` } : {}),
      body: body(section, story, full),
      tags: story.tags.map(tagId),
      ...(full && story.related ? { related: story.related.map((slug) => articleId(section, slug)) } : {}),
      blocks: [block("ShareMenu"), block("LinkedFrom")],
    };
  };
  for (const [section, stories] of Object.entries(articles)) {
    for (const [index, story] of stories.entries()) await put("article", articleId(section, story.slug), data(section, story, index, false));
  }
  for (const [section, stories] of Object.entries(articles)) {
    for (const [index, story] of stories.entries()) {
      const enriched = story.quote || story.related || story.body.some((text) => text.includes("[["));
      if (!enriched) continue;
      const id = articleId(section, story.slug);
      const blocks = (await cms.get(id))!.data.blocks;
      await cms.save(id, { ...data(section, story, index, true), blocks });
      await cms.publish(id);
    }
  }

  // An update written ahead, to go out by itself at its time: the scheduled-publishing timer publishes the draft.
  const story = articles[SCHEDULED_UPDATE.section]!.find((each) => each.slug === SCHEDULED_UPDATE.slug)!;
  const updateId = articleId(SCHEDULED_UPDATE.section, SCHEDULED_UPDATE.slug);
  const current = (await cms.get(updateId))!.data;
  const updated = data(SCHEDULED_UPDATE.section, { ...story, body: [...story.body, SCHEDULED_UPDATE.paragraph], updateNote: SCHEDULED_UPDATE.note }, articles[SCHEDULED_UPDATE.section]!.indexOf(story), true);
  await cms.save(updateId, { ...updated, blocks: current.blocks });
  await cms.schedule(updateId, "publish", new Date(Date.now() + 2 * 86_400_000));

  await put("landing", "page-search", { title: "Search", path: "/search", blocks: [block("Search")] });
  await put("landing", "page-tips", {
    title: "Send us a tip",
    path: "/tips",
    blocks: [
      block("Text", { text: "Tell us what you have seen or heard. A reporter reads every message, and we never publish your name without asking." }),
      block("Form", {
        name: "tips",
        fields: [
          { label: "Your name", name: "name", type: "text", required: true },
          { label: "Email or phone", name: "contact", type: "text", required: true },
          { label: "What's happening", name: "message", type: "textarea", required: true },
        ],
        submitLabel: "Send to the newsroom",
        sent: "Thank you. A reporter will read this today.",
      }),
    ],
  });
  await put("landing", "page-about", {
    title: "About the Ledger",
    path: "/about",
    blocks: [
      block("Text", { text: "The Harbor Ledger has reported on Wrenmouth and the Ossory Sound since 1871. It is published online every day and in print every Thursday, from an office above the covered market on Lantern Row." }),
      block("Text", { text: "Our reporters live here. If something is happening on your street, at your school or on your boat, we want to hear about it." }),
      block("Button", { label: "Send us a tip", to: link("page-tips"), variant: "primary" }),
    ],
  });

  // The front page, as an editor composed it: picked stories, section promos (one fragment, placed six times with
  // different parameters), the latest list and the sign-up.
  const all = Object.entries(articles).flatMap(([section, stories]) => stories.map((story) => ({ section, story, id: articleId(section, story.slug) })));
  const newest = [...all].sort((a, b) => b.story.date.localeCompare(a.story.date));
  const pick = (section: string, skip = 0) => newest.filter((entry) => entry.section === section)[skip]!.id;
  // The lead is the newest long story about the storm and its aftermath, which has the photo to match.
  const leadId = newest.find((entry) => entry.story.tags.includes("storms") && entry.story.body.length > 4 && (photoPools[entry.section] ?? []).length > 0)!.id;
  await put("fragment", "frag-section-promo", {
    name: "Section promo",
    blocks: [
      {
        id: "promobox",
        type: "Box",
        props: { element: "section" },
        slots: {
          children: [
            { id: "promostories", type: "SectionStories", props: { section: sectionId("town-hall"), count: 3 } },
            { id: "promolink", type: "Button", props: { label: "More from Town Hall", to: link(sectionId("town-hall")), variant: "link" } },
          ],
        },
      },
    ],
    params: [
      { block: "promostories", prop: "section", label: "Section" },
      { block: "promostories", prop: "count", label: "How many stories" },
      { block: "promolink", prop: "label", label: "Link text" },
      { block: "promolink", prop: "to", label: "Link to" },
    ],
  });
  const promo = (slug: string, count?: number): Block => {
    const section = sections.find((each) => each.slug === slug)!;
    return block("Fragment", {
      fragment: "frag-section-promo",
      overrides: {
        promostories: { type: "SectionStories", props: { section: sectionId(slug), ...(count ? { count } : {}) } },
        promolink: { type: "Button", props: { label: `More from ${section.name}`, to: link(sectionId(slug)) } },
      },
    });
  };
  const breakingStory = newest.find((entry) => entry.section === "news")!;
  const spacing = (size: number) => ({ token: `spacing.${size}` });
  await put("homepage", "page-home", {
    title: "The Harbor Ledger: news from Wrenmouth",
    path: "/",
    blocks: [
      block("BreakingBanner", { label: "Latest", message: breakingStory.story.title, to: link(breakingStory.id) }),
      block("Columns", { columns: 2, minWidth: "20rem", gap: spacing(8) }, {
        children: [
          block("LeadStory", { story: leadId, layout: "stacked" }),
          block("StoryList", { heading: "Top stories", look: "numbered", stories: [pick("town-hall"), pick("coast"), pick("business"), pick("sports"), pick("schools")] }),
        ],
      }),
      block("Columns", { columns: 3, minWidth: "16rem", gap: spacing(8) }, { children: [promo("town-hall"), promo("coast"), promo("business")] }),
      block("Columns", { columns: 2, minWidth: "20rem", gap: spacing(8) }, {
        children: [
          block("Latest", { heading: "Latest", count: 10 }),
          block("Stack", { gap: spacing(8) }, {
            children: [block("Newsletter"), block("StoryList", { heading: "Opinion", look: "list", stories: [pick("opinion"), pick("opinion", 1), pick("opinion", 2)] })],
          }),
        ],
      }),
      block("Columns", { columns: 3, minWidth: "16rem", gap: spacing(8) }, { children: [promo("sports"), promo("schools", 2), promo("culture")] }),
    ],
  });

  const { header, footer } = layout();
  await put("fragment", regionFragmentId("header"), { name: "Site header", blocks: [header], params: [] });
  await put("fragment", regionFragmentId("footer"), { name: "Site footer", blocks: [footer], params: [] });
  await put("siteSettings", "settings", { siteName: "The Harbor Ledger" });
}
