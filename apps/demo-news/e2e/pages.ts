/** One page of every page type, with the interactive components each uses. */
export const pages = [
  { type: "homepage", path: "/", id: "page-home", interactive: ["BreakingBanner", "Newsletter"] },
  { type: "section", path: "/coast", id: "section-coast", interactive: [] },
  { type: "article", path: "/town-hall/dredging-deal-council-harbor-cooperative-split", id: "article-town-hall-dredging-deal-council-harbor-cooperative-split", interactive: ["ShareMenu"] },
  { type: "author", path: "/authors/owen-salt", id: "author-owen-salt", interactive: [] },
  { type: "tag", path: "/tags/harbor", id: "tag-harbor", interactive: [] },
  { type: "landing", path: "/search", id: "page-search", interactive: [] },
] as const;

export const schemes = ["light", "dark"] as const;

/** The islands this site registers. */
export const islands = ["BreakingBanner", "Newsletter", "ShareMenu"] as const;
