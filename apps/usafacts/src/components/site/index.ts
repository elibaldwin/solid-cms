import { f, type RegionInitial } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { htmlDoc } from "../text/html-doc";
import { menuLink } from "./links";

const list = (label: string, help?: string) => f.array(menuLink, { label, default: [], ...(help ? { help } : {}) });

/** The header region's one component (SHELL-1). Its links are as the imported header had them. */
export const siteHeader = component(
  deferred(() => import("./SiteHeader")),
  {
    name: "SiteHeader",
    label: "Site header",
    mode: "static",
    group: "Site",
    props: {
      topics: list("Topics", "The first ones show in the bar on a wide screen; the rest, and the links below, are under More."),
      more: list("More links"),
      newsletterText: f.text({ label: "Subscribe text" }),
      newsletterSecondaryText: f.richText({ label: "Subscribe description" }),
      mobileTopicsTitle: f.text({ label: "Phone menu heading", default: "Topics" }),
      mobileTopics: list("Phone menu topics"),
      mobileMore: list("Phone menu links"),
      // SEARCH-3: the search dialog's trending cards are the imported search examples' terms.
      examples: f.query("search-examples", { select: { searchTerms: true }, orderBy: { id: "asc" }, limit: 20 }),
    },
  },
);

const social = [
  ["Instagram", "https://www.instagram.com/usafacts"],
  ["Facebook", "https://www.facebook.com/USAFacts"],
  ["X", "https://x.com/USAFacts"],
  ["LinkedIn", "https://www.linkedin.com/company/usafacts"],
  ["Threads", "https://www.threads.net/@usafacts"],
  ["TikTok", "https://www.tiktok.com/@usafacts.org"],
  ["YouTube", "https://www.youtube.com/@USAFacts_Official"],
  ["Reddit", "https://www.reddit.com/user/USAFacts/"],
].map(([title, url]) => ({ title: title!, url: url! }));

/** The footer region's one component (SHELL-1). */
export const siteFooter = component(
  deferred(() => import("./SiteFooter")),
  {
    name: "SiteFooter",
    label: "Site footer",
    mode: "static",
    group: "Site",
    props: {
      statement: f.text({ label: "Statement" }),
      button: f.object({ title: f.text({ label: "Button text" }), url: f.text({ label: "Button address" }) }, { label: "Button" }),
      newsletterText: f.text({ label: "Subscribe text" }),
      browseTitle: f.text({ label: "First list heading", default: "Browse" }),
      browse: list("First list"),
      moreTitle: f.text({ label: "Second list heading", default: "More" }),
      more: list("Second list"),
      social: f.array(menuLink, { label: "Social links", default: social }),
      legal: f.array(menuLink, { label: "Legal links", default: [{ title: "Terms of service", url: "/terms-and-conditions/" }, { title: "Privacy policy", url: "/privacy-policy/" }] }),
    },
  },
);

type Menu = { menuTitle?: string; menuItems?: unknown[] } | undefined;
/** The header entry's subscribe description, stored as the editor's HTML, as a rich text document. */
export const paragraphsOf = htmlDoc;
const first = async (read: Parameters<RegionInitial>[0], type: string) => (await read.find(type, { limit: 1 }))[0] ?? {};

/** The header region's first props: the imported header entry's menus and text (SHELL-1). */
export const headerFromImport: RegionInitial = async (read) => {
  const header = await first(read, "header");
  const mobile = header.primaryMenuItemsMobile as Menu;
  return {
    topics: header.primaryMenuItemsDesktop ?? [],
    more: header.secondaryMenuItemsDesktop ?? [],
    newsletterText: header.newsletterText,
    newsletterSecondaryText: paragraphsOf(header.newsletterSecondaryText),
    mobileTopicsTitle: mobile?.menuTitle ?? "Topics",
    mobileTopics: mobile?.menuItems ?? [],
    mobileMore: header.secondaryMenuItemsMobile ?? [],
  };
};

/** The footer region's first props: the imported footer entry's text, button and menus (SHELL-1). */
export const footerFromImport: RegionInitial = async (read) => {
  const footer = await first(read, "footer");
  const button = footer.button as { buttonTitle?: string; buttonUrl?: string } | undefined;
  const browse = footer.primaryMenuItems as Menu;
  const more = footer.secondaryMenuItems as Menu;
  return {
    statement: footer.footerText,
    button: { title: button?.buttonTitle, url: button?.buttonUrl },
    newsletterText: footer.newsletterText,
    browseTitle: browse?.menuTitle ?? "Browse",
    browse: browse?.menuItems ?? [],
    moreTitle: more?.menuTitle ?? "More",
    more: more?.menuItems ?? [],
    social,
    legal: [{ title: "Terms of service", url: "/terms-and-conditions/" }, { title: "Privacy policy", url: "/privacy-policy/" }],
  };
};
