// Invented content for the basic pages' headers, forms and page parts: a harbor's sign-up page with its contact form,
// its archive of past letters, the trust and help sections, its sources, a wide callout and Builder's sample counter,
// and a page with a sticky button. Nothing here is from the export. "bun e2e/basic-page-parts-fixture.ts <database url>" makes it.
import { createCms } from "@cms/core/server";
import { createPostgresDb } from "@cms/core/postgres";
import config from "../cms.config";

const [url] = process.argv.slice(2);
const db = createPostgresDb(url!, { max: 2 });
const cms = createCms({ config, db });
const id = (n: number) => `n${String(n).padStart(31, "0")}`;
const put = async (type: string, n: number, data: Record<string, unknown>) => {
  if (await cms.get(id(n))) await cms.save(id(n), data);
  else await cms.create(type, data, { id: id(n) });
  await cms.publish(id(n));
};
const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const text = (key: string, words: string) => ({ id: key, type: "RichText", props: { body: doc(words) } });

await put("basic-page", 1, {
  title: "Harbor letters",
  path: "/harbor",
  searchable: true,
  blocks: [
    { id: "landing", type: "LandingHeader", props: { title: "Harbor letters", description: "Tides, boats and the pier, once a week." }, slots: { children: [text("landing-more", "Read the latest letter")] } },
    { id: "swooshy", type: "SwooshyHeader", props: { title: "Get the harbor letter", subheading: "Tides and boats, weekly.", showSubscribeForm: true } },
    {
      id: "letters",
      type: "Archive",
      props: {
        title: "Past letters",
        showArrow: true,
        defaultState: "collapsed",
        cards: [
          {
            headline: "March",
            items: [
              { title: "Spring tides arrive", url: "/harbor/spring-tides", date: "2026-03-03T03:30:00.000Z" },
              { title: "The pier reopens" },
              { title: "Tide tables by mail", url: "https://nam02.safelinks.protection.outlook.com/?url=https%3A%2F%2Fharbor.example%2Ftides&data=05%7C02&reserved=0", date: "2026-03-09T07:00:00.000Z" },
              { title: "A tracked letter", url: "https://ctrk.klclick1.com/l/01HARBOR_tracked", date: "2026-03-16T07:00:00.000Z" },
            ],
          },
          { headline: "February", items: [{ title: "Ice on the moorings", url: "/harbor/ice", date: "2026-02-09T08:00:00.000Z" }] },
          // SIGNUP-2: more months than a row shows, to step through.
          { headline: "January", items: [{ title: "The longest night", url: "/harbor/night", date: "2026-01-12T08:00:00.000Z" }] },
          { headline: "December", items: [{ title: "Lights on the pier", url: "/harbor/lights", date: "2025-12-08T08:00:00.000Z" }] },
          { headline: "November", items: [{ title: "Storm season", url: "/harbor/storms", date: "2025-11-10T08:00:00.000Z" }] },
        ],
      },
    },
    { id: "slashed-button", type: "Button", props: { title: "Open the charts", url: "/harbor/charts/" } },
    { id: "tracked-button", type: "Button", props: { title: "Read the tracked letter", url: "https://ctrk.klclick.com/l/01HARBOR_button" } },
    {
      id: "tracked-text",
      type: "RichText",
      props: {
        body: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "Ask " },
                { type: "text", text: "the tide office", marks: [{ type: "link", attrs: { href: "https://nam02.safelinks.protection.outlook.com/?url=https%3A%2F%2Fharbor.example%2Foffice&reserved=0" } }] },
                { type: "text", text: " or see " },
                { type: "text", text: "the high tide chart", marks: [{ type: "link", attrs: { href: "/harbor/charts/?tide=high#map" } }] },
                { type: "text", text: " or read " },
                { type: "text", text: "the tracked note", marks: [{ type: "link", attrs: { href: "https://ctrk.klclick.com/l/01HARBOR_text" } }] },
                { type: "text", text: "." },
              ],
            },
          ],
        },
      },
    },
    { id: "reports", type: "Archive", props: { title: "Past reports", showArrow: false, cards: [{ headline: "2025", items: [{ title: "The harbor in 2025", url: "/harbor/2025" }] }] } },
    {
      id: "trust",
      type: "TrustModule",
      props: {
        heading: "Why sailors trust the harbor letter",
        mode: "Expandable (accordion)",
        firstCardOpen: true,
        allowMultipleOpen: false,
        showStripe: true,
        cards: [
          { title: "Measured at the pier", body: doc("Every tide is read off the pier's own gauge.") },
          { title: "Checked twice", body: doc("A second keeper reads the gauge an hour later."), showCta: true, ctaText: "See the gauge", ctaUrl: "/harbor/gauge" },
        ],
        learnMoreText: "About the harbor",
        learnMoreUrl: "/harbor/about",
        learnMoreOpenInNewWindow: true,
      },
    },
    {
      id: "help",
      type: "HowWeCanHelp",
      props: {
        label: "How the harbor helps",
        groups: [
          { label: "Sailors", color: "Indigo", cards: [{ kind: "Search", heading: "Find a mooring", searchDescription: "Search the harbor's berths." }, { kind: "Basic", type: "Large", title: doc("Tide tables"), url: "/harbor/tides" }] },
          { label: "Fishers", color: "Green", cards: [{ kind: "Basic", type: "Large", title: doc("Catch limits"), url: "/harbor/catch" }] },
        ],
      },
    },
    {
      id: "sources",
      type: "SourcesOnFooter",
      props: {
        description: "Every number here came from the harbor's own offices.",
        agencies: [
          { name: "Harbor Master's Office", builderSourceNames: [{ sourceName: "Tide gauge" }, { sourceName: "Berth list" }, { sourceName: "Pier log" }] },
          { name: "Coast Survey", builderSourceNames: [{ sourceName: "Depth chart" }] },
          { name: "Lighthouse Board" },
        ],
      },
    },
    { id: "callout", type: "Wide Callout Card", props: { text: "The harbor is only as safe as its charts.", buttonText: "Read the charts", buttonUrl: "/harbor/charts", openInNewWindow: true } },
    { id: "symbol", type: "SymbolSkeleton", props: { width: { desktop: "195" }, height: { desktop: "184" } }, slots: { children: [text("symbol-text", "Inside the symbol")] } },
    { id: "counter", type: "Counter", props: { initialCount: 7 } },
    {
      id: "contact",
      type: "ContactForm",
      props: { headline: "Write to the harbor", description: "Questions about berths or tides.", background: "grey", nameFieldLabel: "Your name", emailFieldLabel: "Your email", messageFieldLabel: "Your message", additionalFields: [{ displayName: "Boat name" }], buttonText: "Send it" },
    },
  ],
});
await put("basic-page", 2, {
  title: "Sign the harbor petition",
  path: "/harbor/petition",
  searchable: true,
  blocks: [
    { id: "sticky", type: "StickyButton", props: { title: "Skip to signing", anchorId: "sign", style: "Primary", size: "Large", fullWidth: true, variant: "default" } },
    { id: "intro", type: "LandingHeader", props: { title: "Sign the petition", description: "Keep the old pier open." } },
    { id: "sign", type: "ContactForm", anchor: "sign", props: { headline: "Sign here", background: "magenta" } },
  ],
});
// Two rows as the import keeps Builder's: one that stacks below a tablet's width, its second column with a spacer
// shown only while it is stacked, and one that stacks below a phone's.
const column = (key: string, words: string, before: unknown[] = []) => ({ id: `${key}-box`, type: "Box", props: {}, slots: { children: [...before, text(key, words)] } });
await put("basic-page", 3, {
  title: "Harbor rows",
  path: "/harbor/rows",
  searchable: true,
  blocks: [
    {
      id: "row-tablet",
      type: "Columns",
      props: { columns: 2, space: 24, stackAt: "tablet" },
      slots: { children: [column("tablet-left", "The left column"), column("tablet-right", "The right column", [{ id: "tablet-spacer", type: "Spacer", props: { size: "M" }, styles: { "": { display: { raw: "flex" } }, lg: { display: { raw: "none" } } } }])] },
    },
    {
      id: "row-mobile",
      type: "Columns",
      props: { columns: 2, space: 24, stackAt: "mobile" },
      slots: { children: [column("mobile-left", "The first phone column"), column("mobile-right", "The second phone column")] },
    },
  ],
});
await db.close();
