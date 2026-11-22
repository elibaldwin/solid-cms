import { expect, test } from "bun:test";
import { footerFromImport, headerFromImport } from "../src/components/site";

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
