import { FRAGMENT, type Block } from "@cms/core";
import { absoluteUrl } from "@cms/seo";
import { youtubeId } from "../components/video/player";

/**
 * LD-1: the structured data live's routes write about a page, from the same fields: a NewsArticle on answers, explainers
 * and articles, an answer's FAQPage and QAPage, and a VideoObject for each YouTube video the page shows.
 */

export type DatedPage = {
  type: string;
  path: string;
  fields: Record<string, unknown>;
  blocks?: readonly Block[];
  publishedAt?: string;
  updatedAt?: string;
};

const text = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined);
const isoDate = (value: unknown) => {
  if (typeof value !== "string" || value === "") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

/** Every block in reading order, not inside fragments: live finds a page's videos in its own blocks, not its symbols'. */
function* walk(blocks: readonly Block[] | undefined): Generator<Block> {
  for (const block of blocks ?? []) {
    yield block;
    if (block.type === FRAGMENT) continue;
    for (const slot of Object.values(block.slots ?? {})) yield* walk(slot as Block[]);
  }
}

/** The first block of a type, as live's routes look for one: not inside Columns. */
function firstOf(blocks: readonly Block[] | undefined, type: string): Block | undefined {
  for (const block of blocks ?? []) {
    if (block.type === type) return block;
    if (block.type === "Columns") continue;
    for (const slot of Object.values(block.slots ?? {})) {
      const found = firstOf(slot as Block[], type);
      if (found) return found;
    }
  }
  return undefined;
}

type Mark = { type: string; attrs?: Record<string, unknown> };
type Node = { type?: string; text?: string; marks?: Mark[]; content?: Node[]; attrs?: Record<string, unknown> };
const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attribute = (value: string) => escape(value).replace(/"/g, "&quot;");
type Tags = (mark: Mark, origin: string) => [string, string] | undefined;
const MARKS: Record<string, Tags> = {
  // As live's text holds them: a link on the site with its full address.
  link: (mark, origin) => (typeof mark.attrs?.href === "string" ? [`<a href="${attribute(absoluteUrl(mark.attrs.href, origin))}">`, "</a>"] : undefined),
  bold: () => ["<strong>", "</strong>"],
  italic: () => ["<em>", "</em>"],
  underline: () => ["<u>", "</u>"],
  superscript: () => ["<sup>", "</sup>"],
  subscript: () => ["<sub>", "</sub>"],
  highlightTheme: (mark) => (mark.attrs?.theme === "ANSWER" ? ['<span class="answer">', "</span>"] : undefined),
};
function inlineHtml(node: Node, origin: string): string {
  if (node.type === "hardBreak") return "<br>";
  if (node.type === "text") {
    return (node.marks ?? []).reduceRight((inner, mark) => {
      const tags = MARKS[mark.type]?.(mark, origin);
      return tags ? tags[0] + inner + tags[1] : inner;
    }, escape(node.text ?? ""));
  }
  return (node.content ?? []).map((child) => inlineHtml(child, origin)).join("");
}
const LISTS: Record<string, string> = { bulletList: "ul", orderedList: "ol", listItem: "li", blockquote: "blockquote" };
function blockHtml(node: Node, origin: string): string {
  const level = Number(node.attrs?.level) || 2;
  if (node.type === "heading") return `<h${level}>${inlineHtml(node, origin)}</h${level}>`;
  const tag = LISTS[node.type ?? ""];
  if (tag) return `<${tag}>${(node.content ?? []).map((child) => blockHtml(child, origin)).join("")}</${tag}>`;
  return `<p>${inlineHtml(node, origin)}</p>`;
}
/** A rich text as HTML: one paragraph as its words, as live's text block holds it, or each block in its element. */
export function richHtml(doc: unknown, origin: string): string | undefined {
  const content = (doc as Node | undefined)?.content ?? [];
  const html = content.length === 1 && content[0]!.type === "paragraph" ? inlineHtml(content[0]!, origin) : content.map((node) => blockHtml(node, origin)).join("");
  return text(html.replace(/<br>$/, ""));
}

const ORGANIZATION = { areaServed: "United States", duns: "4d9afcf0ebf27bc3f1e5a8294d285c80", email: "info@usafacts.org", founder: "Steve Ballmer", legalName: "USAFacts Institute" };
const LOGO = "https://staticweb.usafacts.org/static/images/default-meta-image.jpg";

function newsArticle(page: { title: string; published?: string; modified?: string; effective?: string; image?: string; vizLab?: boolean }) {
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: page.title,
    ...(page.published ? { datePublished: page.published } : {}),
    ...(page.modified ? { dateModified: page.modified } : {}),
    ...(page.effective ? { effectiveDateUpdated: page.effective } : {}),
    ...(page.image ? { image: [page.image] } : {}),
    author: {
      "@context": "http://schema.org",
      "@type": "Organization",
      "@id": "http://usafacts.org",
      name: page.vizLab ? "The USAFacts Viz Lab" : "USAFacts",
      areaServed: ORGANIZATION.areaServed,
      duns: ORGANIZATION.duns,
      email: ORGANIZATION.email,
      url: "https://usafacts.org",
      logo: LOGO,
      founder: ORGANIZATION.founder,
      legalName: ORGANIZATION.legalName,
    },
    publisher: { "@type": "Organization", name: "USAFacts", logo: LOGO },
  };
}

function answerQuestion(page: DatedPage, origin: string) {
  const answer = richHtml(firstOf(page.blocks, "RichText")?.props.body, origin);
  if (!answer) return [];
  const site = `${origin.replace(/\/$/, "")}/`;
  const author = { "@context": "https://schema.org", "@type": "Organization", "@id": site, name: "USAFacts", ...ORGANIZATION, url: site, logo: `${site}static/images/default-meta-image.jpg` };
  const question = {
    "@type": "Question",
    name: typeof page.fields.title === "string" ? page.fields.title : "",
    answerCount: 1,
    author,
    acceptedAnswer: { "@type": "Answer", text: answer, author, url: page.path, ...(page.publishedAt ? { datePublished: page.publishedAt } : {}), ...(page.updatedAt ? { dateModified: page.updatedAt } : {}) },
  };
  return [
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [question] },
    { "@context": "https://schema.org", "@type": "QAPage", mainEntity: question },
  ];
}

/** The page's YouTube videos, as live finds them: its own video, then each AnalyticsVideo block's, once each. */
function pageVideos(page: DatedPage): { id: string; title?: string }[] {
  const found: { id: string; title?: string }[] = [];
  const own = youtubeId(text(page.fields.videoUrl));
  if (own) found.push({ id: own });
  for (const block of walk(page.blocks)) {
    if (block.type !== "AnalyticsVideo") continue;
    const config = block.props.videoConfig as { desktopVideoId?: unknown; videoId?: unknown } | undefined;
    const id = config ? youtubeId(text(config.desktopVideoId) ?? text(config.videoId)) : youtubeId(text(block.props.url));
    if (id) found.push({ id, ...(text(block.props.title) ? { title: text(block.props.title) } : {}) });
  }
  return found.filter((video, index) => found.findIndex((other) => other.id === video.id) === index);
}

function videoObjects(page: DatedPage, description: string | undefined, uploaded: string | undefined) {
  if (!uploaded) return [];
  return pageVideos(page).map((video) => ({
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": `https://www.youtube.com/watch?v=${video.id}`,
    name: video.title ?? text(page.fields.title) ?? "",
    ...(description ? { description } : {}),
    thumbnailUrl: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
    uploadDate: uploaded,
    embedUrl: `https://www.youtube.com/embed/${video.id}`,
  }));
}

const isVideo = (item: unknown) => !!item && typeof item === "object" && (item as Record<string, unknown>)["@type"] === "VideoObject";
/** What the SEO field holds, with its videos taken out when the page's own are written. */
function withoutVideos(authored: unknown[]): unknown[] {
  return authored.flatMap((item) => {
    if (!Array.isArray(item)) return isVideo(item) ? [] : [item];
    const rest = item.filter((each) => !isVideo(each));
    return rest.length > 0 ? [rest] : [];
  });
}

/** Where each kind of page takes its videos' description and upload date from, as live's routes do. */
function videoSource(page: DatedPage): { description?: string; uploaded?: string } {
  const fields = page.fields;
  switch (page.type) {
    case "answer-page":
    case "explanser-page":
      return { description: text(fields.seoDescription), uploaded: page.publishedAt };
    case "article-page":
      return { description: text(fields.seoDescription) ?? text(fields.description), uploaded: isoDate(fields.publishedTimestamp) ?? page.publishedAt };
    case "guide-page":
      return { description: text(fields.description), uploaded: page.publishedAt };
    default:
      return { description: text(fields.seoDescription) ?? text(fields.description), uploaded: page.publishedAt };
  }
}

/** A page's structured data: what its SEO field holds (its videos replaced by the page's), and what live's route adds. */
export function structuredData(page: DatedPage | null, written: unknown[], origin: string, shareImage: (page: DatedPage) => string | undefined): unknown[] {
  // Live leaves out an item that names no type.
  const authored = written.filter((item) => Array.isArray(item) || !!(item as Record<string, unknown>)["@type"]);
  if (!page) return authored;
  const { description, uploaded } = videoSource(page);
  const videos = videoObjects(page, description, uploaded);
  const own = videos.length > 0 ? [...withoutVideos(authored), videos.length === 1 ? videos[0] : videos] : authored;
  const fields = page.fields;
  // As live: the title as written, its spaces kept.
  const title = typeof fields.title === "string" ? fields.title : "";
  const effective = isoDate(firstOf(page.blocks, "DataUpdateStatus")?.props.dateUpdated);
  switch (page.type) {
    case "answer-page":
      return [...own, ...answerQuestion(page, origin), newsArticle({ title, published: page.publishedAt, modified: page.updatedAt, effective, image: shareImage(page) })];
    case "explanser-page":
      return [...own, newsArticle({ title, published: page.publishedAt, modified: page.updatedAt, effective, image: shareImage(page) })];
    case "article-page":
      return [...own, newsArticle({ title, published: isoDate(fields.publishedTimestamp), modified: isoDate(fields.updatedTimestamp), image: shareImage(page), vizLab: fields.contentFormat === "viz-lab-page" })];
    default:
      return own;
  }
}
