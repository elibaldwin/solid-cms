/** One page of every page type, with the interactive components each uses. The header, with the basket and the scheme switch in it, is an island on every page. */
export const pages = [
  { type: "home page", path: "/", id: "page-home", interactive: ["Header"] },
  { type: "collection", path: "/collections/shelter", id: "collection-shelter", interactive: ["Header"] },
  { type: "product", path: "/products/larchfold-2-tent", id: "product-larchfold-2-tent", interactive: ["ProductGallery", "VariantPicker", "AddToCart", "Header"] },
  { type: "journal story", path: "/journal/holloway-tinworks", id: "story-holloway-tinworks", interactive: ["Header"] },
  { type: "campaign", path: "/campaigns/autumn-on-the-ridge", id: "page-autumn", interactive: ["Header"] },
  { type: "checkout", path: "/checkout", id: "page-checkout", interactive: ["Checkout", "Header"] },
] as const;

export const schemes = ["light", "dark"] as const;

/** More published pages the specs visit, and the ones QA round 1 commented on: the site checks read these too. */
export const visits = ["/collections/sleep", "/collections/outerwear", "/about"] as const;

export const islands = ["ProductGallery", "VariantPicker", "AddToCart", "Checkout", "OrderConfirmation", "Header"] as const;
