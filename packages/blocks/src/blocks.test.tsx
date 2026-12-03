import { defineConfig, validateBlocks, type Block } from "@cms/core";
import { PublishedBlocks } from "@cms/solid";
import { renderToString } from "@solidjs/web";
import { beforeAll, expect, test } from "vitest";
import { embedSrc } from "./embed";
import { HONEYPOT, createFormHandler } from "./forms";
import { rawHtmlBlock, starterBlocks } from "./index";

const starter = starterBlocks({ richTextEmbeds: ["Divider"] });
const config = defineConfig({ components: Object.values(starter), tokens: { spacing: { 4: { $value: "1rem" }, 8: { $value: "2rem" } } } });
let counter = 0;
const block = (type: string, props: Record<string, unknown> = {}, children?: Block[]): Block => ({ id: `s${counter++}`, type, props, ...(children ? { slots: { children } } : {}) });
const render = (...blocks: Block[]) => renderToString(() => <PublishedBlocks config={config} blocks={blocks} />).replace(/<!--.*?-->/g, "");

beforeAll(async () => {
  // The components are loaded on first render. A string render is synchronous, so they are fetched first.
  await Promise.all(Object.values(starter).map((def) => (def.impl as unknown as { preload(): Promise<unknown> }).preload()));
});

test("PLAT-5: every starter block is an ordinary registered component", () => {
  expect(Object.keys(starter)).toEqual(["Box", "Stack", "Columns", "Grid", "Spacer", "Divider", "Heading", "Text", "RichText", "Image", "Video", "Button", "Embed", "Form"]);
  for (const def of Object.values(starter)) {
    expect(def.mode).toBe("static");
    expect(def.group).toMatch(/^(Layout|Content)$/);
    expect(def.icon).toBeDefined();
  }
  // What the editor would insert for each is valid as it stands, apart from what only a person can supply.
  const fresh = Object.values(starter).map((def) => block(def.name));
  const issues = validateBlocks(config, fresh).map((issue) => `${issue.path.split("/").at(-1)}: ${issue.message}`);
  expect(issues.sort()).toEqual(["body: is required", "image: is required", "label: is required", "text: is required", "text: is required", "to: is required", "url: is required"]);
});

test("PLAT-5: layout blocks take their gaps and sizes from tokens, as custom properties the style editor can override", () => {
  expect(render(block("Box", { element: "section" }, [block("Text", { text: "In a section." })]))).toBe('<section class="cms-box"><p>In a section.</p></section>');
  expect(render(block("Box", {}, []))).toBe('<div class="cms-box"></div>');
  expect(render(block("Stack", { direction: "row", gap: "var(--spacing-4)", align: "center", wrap: true }, [block("Text", { text: "a" }), block("Text", { text: "b" })]))).toBe(
    '<div class="cms-stack" data-direction="row" data-align="center" data-wrap="" style="--cms-gap:var(--spacing-4)"><p>a</p><p>b</p></div>',
  );
  // Defaults say nothing: the stylesheet's own values apply.
  expect(render(block("Stack", {}, []))).toBe('<div class="cms-stack"></div>');
  expect(render(block("Columns", { columns: 3, gap: "var(--spacing-8)" }, [block("Text", { text: "a" })]))).toBe(
    '<div class="cms-columns" style="--cms-columns:3;--cms-min:14rem;--cms-gap:var(--spacing-8)"><p>a</p></div>',
  );
  // An imported Builder row (a space in pixels) keeps its columns, equal without widths, and stacks where it says.
  expect(render(block("Columns", { columns: 2, space: 52 }, []))).toBe('<div class="cms-columns" data-widths="" style="--cms-columns:2;--cms-min:14rem;--cms-gap:52px;--cms-widths:repeat(2, minmax(0, 1fr))"></div>');
  expect(render(block("Columns", { columns: 3, space: 24, stackAt: "mobile" }, []))).toBe('<div class="cms-columns" data-widths="" data-stack="mobile" style="--cms-columns:3;--cms-min:14rem;--cms-gap:24px;--cms-widths:repeat(3, minmax(0, 1fr))"></div>');
  expect(render(block("Grid", { columns: 4 }, []))).toBe('<div class="cms-grid" style="--cms-columns:4"></div>');
  expect(render(block("Spacer", { size: "var(--spacing-8)" }), block("Divider"))).toBe('<div class="cms-spacer" style="--cms-size:var(--spacing-8)" aria-hidden="true"></div><hr class="cms-divider">');
  // A styled block carries its generated class beside the block's own.
  expect(render({ id: "styled", type: "Stack", props: {}, slots: { children: [] }, styles: { "": { gap: { token: "spacing.4" } } } })).toBe('<div class="cms-stack c-styled"></div>');
});

test("PLAT-5: content blocks render what they are given and nothing more", () => {
  expect(render(block("Heading", { text: "Tide tables" }), block("Heading", { text: "Small", level: "4" }), block("Text", { text: "Low water at six." }))).toBe("<h2>Tide tables</h2><h4>Small</h4><p>Low water at six.</p>");
  expect(render(block("RichText", { body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello", marks: [{ type: "bold" }] }] }, { type: "embed", attrs: { block: { id: "e1", type: "Divider", props: {} } } }] } }))).toBe(
    '<div class="cms-rich-text"><p><strong>Hello</strong></p><hr class="cms-divider"></div>',
  );
  const photo = { id: "a1", type: "asset", url: "/media/a1/pier.jpg", width: 800, height: 600, alt: "A pier", mime: "image/jpeg", storageKey: "a1/pier.jpg" };
  const image = render(block("Image", { image: photo, shape: "1:1", caption: "The pier at dusk" }));
  expect(image).toMatch(/^<figure class="cms-image"><img src="\/media\/a1\/pier\.jpg\?w=640&amp;ar=1x1&amp;f=50-50&amp;fm=webp" srcset="[^"]+" sizes="100vw" width="600" height="600" alt="A pier" loading="lazy" decoding="async"><figcaption>The pier at dusk<\/figcaption><\/figure>$/);
  expect(render(block("Button", { label: "Read on", to: { type: "internal", ref: "p1", href: "/about" } }))).toBe('<a class="cms-button" href="/about"><span>Read on</span></a>');
  expect(render(block("Button", { label: "Docs", to: { type: "external", url: "https://example.com", href: "https://example.com" }, variant: "secondary", newTab: true }))).toBe(
    '<a class="cms-button" data-variant="secondary" href="https://example.com" target="_blank" rel="noopener"><span>Docs</span></a>',
  );
});

test("PLAT-5: video and embeds frame only the sites on the list", () => {
  expect(render(block("Video", { file: { url: "/media/v1/clip.mp4", mime: "video/mp4" }, title: "The crossing", poster: { url: "/media/a1/pier.jpg" } }))).toBe(
    '<div class="cms-video" style="--cms-ratio:16 / 9"><video controls preload="metadata" poster="/media/a1/pier.jpg" aria-label="The crossing"><source src="/media/v1/clip.mp4" type="video/mp4"></video></div>',
  );
  expect(render(block("Video", { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10", shape: "4:3" }))).toBe(
    '<div class="cms-video" style="--cms-ratio:4 / 3"><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="YouTube video" loading="lazy" allow="fullscreen; picture-in-picture; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>',
  );
  // A map is not a video.
  expect(render(block("Video", { url: "https://www.openstreetmap.org/#map=14/52.37/4.89" }))).toBe('<div class="cms-video" style="--cms-ratio:16 / 9"></div>');
  expect(render(block("Embed", { url: "https://vimeo.com/76979871", title: "A film" }))).toContain('<iframe src="https://player.vimeo.com/video/76979871" title="A film" loading="lazy"');
  expect(render(block("Embed", { url: "https://vimeo.com/76979871" }))).toContain('sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"');
  // Anything else is a link to it, and an address that would run script is nothing at all.
  expect(render(block("Embed", { url: "https://example.com/widget", title: "A widget" }))).toBe('<a href="https://example.com/widget" rel="noopener">A widget</a>');
  expect(render(block("Embed", { url: "javascript:alert(1)" }))).toBe("");

  expect(embedSrc("https://youtu.be/dQw4w9WgXcQ")).toEqual({ provider: "YouTube", src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" });
  expect(embedSrc("https://www.youtube.com/shorts/abc123DEF_-")?.src).toBe("https://www.youtube-nocookie.com/embed/abc123DEF_-");
  expect(embedSrc("https://www.google.com/maps/place/Harbor+Office/@52.1,4.3,17z")).toEqual({ provider: "Google Maps", src: "https://www.google.com/maps?q=Harbor%20Office&output=embed" });
  expect(embedSrc("https://www.google.com/maps/embed?pb=!1m18")?.src).toBe("https://www.google.com/maps/embed?pb=!1m18");
  expect(embedSrc("https://www.openstreetmap.org/#map=14/52.37000/4.89000")?.src).toBe("https://www.openstreetmap.org/export/embed.html?bbox=4.86803%2C52.35901%2C4.91197%2C52.38099&layer=mapnik&marker=52.37,4.89");
  expect(embedSrc("https://open.spotify.com/episode/4rOoJ6Egrf8K2IrywzwOMk?si=x")?.src).toBe("https://open.spotify.com/embed/episode/4rOoJ6Egrf8K2IrywzwOMk");
  for (const refused of ["http://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/watch?v=<script>", "https://evil.example/?u=https://vimeo.com/76979871", "not a url", undefined]) {
    expect(embedSrc(refused)).toBeNull();
  }
});

test("PLAT-5: a form posts to the host's handler without script, and its handler is whatever the host registers", async () => {
  const html = render(block("Form", { name: "contact" }));
  expect(html).toContain('<form class="cms-form" method="post" action="/forms/contact">');
  expect(html).toContain('<p class="cms-form-sent" id="form-contact-sent" role="status">Thank you. Your message was sent.</p>');
  expect(html).toContain('<label><span>Email</span><input type="email" name="email" required></label>');
  expect(html).toContain('<label><span>Message</span><textarea name="message" required rows="4"></textarea></label>');
  expect(html).toContain('<button class="cms-button" type="submit">Send</button>');
  expect(html).not.toContain("<script");

  const received: Record<string, string>[] = [];
  const handle = createFormHandler({ contact: (fields) => void received.push(fields) });
  const post = (path: string, fields: Record<string, string>, referer = "https://site.test/contact?from=nav") => {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) body.set(name, value);
    return handle(new Request(`https://site.test${path}`, { method: "POST", body, headers: { referer } }));
  };
  const sent = await post("/forms/contact", { name: "Ada", email: "ada@example.com", message: "Hello" });
  expect(sent?.status).toBe(303);
  // Back to the page it came from, at the thank-you message.
  expect(sent?.headers.get("location")).toBe("/contact?from=nav#form-contact-sent");
  expect(received).toEqual([{ name: "Ada", email: "ada@example.com", message: "Hello" }]);

  // A script that filled the hidden field is answered the same way, and nothing is handled.
  expect((await post("/forms/contact", { name: "Bot", [HONEYPOT]: "https://spam.example" }))?.status).toBe(303);
  expect(received).toHaveLength(1);
  // The redirect never leaves the site, and a form nobody registered doesn't exist.
  expect((await post("/forms/contact", { name: "Eve" }, "https://evil.example/phish"))?.headers.get("location")).toBe("/#form-contact-sent");
  expect((await post("/forms/constructor", {}))?.status).toBe(404);
  expect(await handle(new Request("https://site.test/forms/contact"))).toBeNull();
  expect(await handle(new Request("https://site.test/about", { method: "POST" }))).toBeNull();
});

test("FIELD-4: raw HTML is stored as it is and written into the published page only when the host allows it", async () => {
  const strict = rawHtmlBlock();
  await (strict.impl as unknown as { preload(): Promise<unknown> }).preload();
  const rawConfig = defineConfig({ components: [strict] });
  const markup = '<iframe src="https://example.org/map"></iframe><script>window.ran = true</script>';
  const draw = () => renderToString(() => <PublishedBlocks config={rawConfig} blocks={[{ id: "r1", type: "RawHtml", props: { html: markup } }]} />).replace(/<!--.*?-->/g, "");
  expect(validateBlocks(rawConfig, [{ id: "r1", type: "RawHtml", props: { html: markup } }])).toEqual([]);
  expect(draw()).not.toContain("iframe");
  rawHtmlBlock({ allowRawHtml: true });
  expect(draw()).toContain(`<div data-raw-html>${markup}</div>`);
  rawHtmlBlock();
});

test("QUIET-2: with a list of hosts, stored markup keeps only what runs or loads from them", async () => {
  const listed = rawHtmlBlock({ allowRawHtml: { code: ["charts.example"], media: ["images.example"] } });
  await (listed.impl as unknown as { preload(): Promise<unknown> }).preload();
  const rawConfig = defineConfig({ components: [listed] });
  const draw = (html: string) => renderToString(() => <PublishedBlocks config={rawConfig} blocks={[{ id: "r1", type: "RawHtml", props: { html } }]} />).replace(/<!--.*?-->/g, "");
  const kept = draw('<p>Text</p><iframe src="https://charts.example/c/1/" title="Chart"></iframe><script src="https://charts.example/embed.js"></script><img src="https://images.example/a.png" alt="A"><img src="/media/b.png" alt="B">');
  expect(kept).toContain('<iframe src="https://charts.example/c/1/" title="Chart"></iframe>');
  expect(kept).toContain('<script src="https://charts.example/embed.js"></script>');
  expect(kept).toContain('src="https://images.example/a.png"');
  expect(kept).toContain('src="/media/b.png"');

  const dropped = draw(
    [
      "<script>window.ran = true</script>",
      '<script src="https://tracker.example/t.js"></script>',
      '<script src="//tracker.example/t.js"></script>',
      '<p onclick="steal()" onmouseover="steal()">Hover</p>',
      '<a href="javascript&#58;steal()">One</a><a href="java	script:steal()">Two</a><a href="https://example.org/ok?a=1&amp;b=2">Three</a>',
      '<img src="https://tracker.example/pixel.gif"><img srcset="https://images.example/a.png 1x, https://tracker.example/b.png 2x">',
      '<link rel="stylesheet" href="https://tracker.example/s.css"><link rel="preconnect" href="https://images.example"><base href="https://tracker.example/"><meta http-equiv="refresh" content="0;url=https://tracker.example">',
      '<style>p>b{background:url(https://tracker.example/x.png)}@import "https://tracker.example/i.css";</style>',
      '<iframe src="https://www.youtube.com/embed/abc" title="A film"></iframe><iframe srcdoc="<script>steal()</script>"></iframe><iframe src="https:\\\\tracker.example/x"></iframe>',
      '<svg><script>steal()</script></svg>',
    ].join(""),
  );
  expect(dropped).not.toMatch(/<script|onclick|onmouseover|javascript|tracker\.example\/(t\.js|pixel|b\.png|s\.css|x\.png|i\.css)|<base|<meta|srcdoc|preconnect/i);
  expect(dropped).toContain("<p>Hover</p>");
  expect(dropped).toContain('href="https://example.org/ok?a=1&amp;b=2"');
  expect(dropped).toContain("p>b{background:none}");
  // A frame from a host that isn't listed becomes a link to it.
  expect(dropped).toContain('<a class="cms-raw-html-link" href="https://www.youtube.com/embed/abc" rel="noopener">A film</a>');
  expect(dropped).not.toContain("<iframe");
  rawHtmlBlock();
});

test("QUIET-2: a host listed for frames only keeps its frames as they are, and still runs no script", async () => {
  const listed = rawHtmlBlock({ allowRawHtml: { code: [], media: [], frames: ["www.youtube.com"] } });
  await (listed.impl as unknown as { preload(): Promise<unknown> }).preload();
  const rawConfig = defineConfig({ components: [listed] });
  const html = renderToString(() => <PublishedBlocks config={rawConfig} blocks={[{ id: "r1", type: "RawHtml", props: { html: '<iframe width="560" height="315" src="https://www.youtube.com/embed/abc123" title="A film"></iframe><script src="https://www.youtube.com/iframe_api"></script>' } }]} />).replace(/<!--.*?-->/g, "");
  expect(html).toContain('<iframe width="560" height="315" src="https://www.youtube.com/embed/abc123" title="A film"></iframe>');
  expect(html).not.toContain("<script");
  rawHtmlBlock();
});
