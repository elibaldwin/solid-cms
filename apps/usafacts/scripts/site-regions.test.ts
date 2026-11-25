import { expect, test } from "bun:test";
import { footerFromImport, headerFromImport, paragraphsOf } from "../src/components/site";

const reader = (entries: Record<string, Record<string, unknown>>) => ({ find: async (type: string) => (entries[type] ? [entries[type]!] : []) });

test("SHELL-1: the header and footer regions start from the imported header and footer entries", async () => {
  const header = await headerFromImport(
    reader({
      header: {
        newsletterText: "Facts, weekly.",
        primaryMenuItemsDesktop: [{ title: "Rivers", url: "/rivers/" }],
        secondaryMenuItemsDesktop: [{ title: "Field notes", url: "/notes/" }],
        primaryMenuItemsMobile: { menuTitle: "Subjects", menuItems: [{ title: "Rivers", url: "/rivers/" }] },
        secondaryMenuItemsMobile: [{ title: "About", url: "/about/" }],
      },
    }),
  );
  expect(header).toEqual({
    topics: [{ title: "Rivers", url: "/rivers/" }],
    more: [{ title: "Field notes", url: "/notes/" }],
    newsletterText: "Facts, weekly.",
    newsletterSecondaryText: undefined,
    mobileTopicsTitle: "Subjects",
    mobileTopics: [{ title: "Rivers", url: "/rivers/" }],
    mobileMore: [{ title: "About", url: "/about/" }],
  });
  const footer = await footerFromImport(
    reader({ footer: { footerText: "Plain numbers.", button: { buttonTitle: "Read more", buttonUrl: "/about/" }, primaryMenuItems: { menuTitle: "Browse", menuItems: [{ title: "Rivers", url: "/rivers/" }] } } }),
  );
  expect(footer).toMatchObject({ statement: "Plain numbers.", button: { title: "Read more", url: "/about/" }, browseTitle: "Browse", browse: [{ title: "Rivers", url: "/rivers/" }], moreTitle: "More", more: [] });
  // A site with no header entry starts with empty lists.
  expect(await headerFromImport(reader({}))).toMatchObject({ topics: [], more: [], mobileTopics: [] });
});

test("SHELL-1: the header's subscribe description comes over from the editor's HTML as paragraphs and links", () => {
  expect(paragraphsOf('<p><span style="color: rgb(1, 2, 3);">Read the </span><a href="/archive/">old letters</a><span> &amp; more.</span></p>')).toEqual({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "Read the " }, { type: "text", text: "old letters", marks: [{ type: "link", attrs: { href: "/archive/" } }] }, { type: "text", text: " & more." }] }],
  });
  expect(paragraphsOf("")).toBeUndefined();
  // A methodology's list comes over as a list.
  expect(paragraphsOf("<ul> <li>First</li> <li>Second &lt;b&gt;</li></ul><p>After.</p>")).toEqual({
    type: "doc",
    content: [
      { type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "First" }] }] }, { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Second <b>" }] }] }] },
      { type: "paragraph", content: [{ type: "text", text: "After." }] },
    ],
  });
});

