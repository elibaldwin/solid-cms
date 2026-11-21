/** One page of every page type, with the interactive components each uses. The header, with its scheme switch, is an island on every page. */
export const pages = [
  { type: "homepage", path: "/", id: "page-home", interactive: ["BreakingBanner", "Newsletter", "Header"] },
  { type: "section", path: "/coast", id: "section-coast", interactive: ["Header"] },
  { type: "article", path: "/town-hall/dredging-deal-council-harbor-cooperative-split", id: "article-town-hall-dredging-deal-council-harbor-cooperative-split", interactive: ["ShareMenu", "Header"] },
  { type: "author", path: "/authors/owen-salt", id: "author-owen-salt", interactive: ["Header"] },
  { type: "tag", path: "/tags/harbor", id: "tag-harbor", interactive: ["Header"] },
  { type: "landing", path: "/search", id: "page-search", interactive: ["Header"] },
] as const;

export const schemes = ["light", "dark"] as const;

/** More published pages the specs visit, and the ones QA round 1 commented on: the site checks read these too. */
export const visits = ["/town-hall", "/about", "/tips", "/search?q=seawall", "/tags/regatta"] as const;

/** The islands this site registers. */
export const islands = ["BreakingBanner", "Newsletter", "ShareMenu", "Header"] as const;
