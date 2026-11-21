/** One page of every page type, with the interactive components each uses. The basket and the scheme switch are in the header, on every page. */
export const pages = [
  { type: "home page", path: "/", id: "page-home", interactive: ["CartDrawer", "SchemeToggle"] },
  { type: "collection", path: "/collections/shelter", id: "collection-shelter", interactive: ["CartDrawer", "SchemeToggle"] },
  { type: "product", path: "/products/larchfold-2-tent", id: "product-larchfold-2-tent", interactive: ["CartDrawer", "ProductGallery", "VariantPicker", "AddToCart", "SchemeToggle"] },
  { type: "journal story", path: "/journal/holloway-tinworks", id: "story-holloway-tinworks", interactive: ["CartDrawer", "SchemeToggle"] },
  { type: "campaign", path: "/campaigns/autumn-on-the-ridge", id: "page-autumn", interactive: ["CartDrawer", "SchemeToggle"] },
  { type: "checkout", path: "/checkout", id: "page-checkout", interactive: ["CartDrawer", "Checkout", "SchemeToggle"] },
] as const;

export const schemes = ["light", "dark"] as const;

/** More published pages the specs visit, and the ones QA round 1 commented on: the site checks read these too. */
export const visits = ["/collections/sleep", "/collections/outerwear", "/about"] as const;

export const islands = ["ProductGallery", "VariantPicker", "AddToCart", "CartDrawer", "Checkout", "OrderConfirmation", "SchemeToggle"] as const;
