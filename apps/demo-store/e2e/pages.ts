/** One page of every page type, with the interactive components each uses. The basket is in the header, on every page. */
export const pages = [
  { type: "home page", path: "/", id: "page-home", interactive: ["CartDrawer"] },
  { type: "collection", path: "/collections/shelter", id: "collection-shelter", interactive: ["CartDrawer"] },
  { type: "product", path: "/products/larchfold-2-tent", id: "product-larchfold-2-tent", interactive: ["CartDrawer", "ProductGallery", "VariantPicker", "AddToCart"] },
  { type: "journal story", path: "/journal/holloway-tinworks", id: "story-holloway-tinworks", interactive: ["CartDrawer"] },
  { type: "campaign", path: "/campaigns/autumn-on-the-ridge", id: "page-autumn", interactive: ["CartDrawer"] },
  { type: "checkout", path: "/checkout", id: "page-checkout", interactive: ["CartDrawer", "Checkout"] },
] as const;

export const schemes = ["light", "dark"] as const;

export const islands = ["ProductGallery", "VariantPicker", "AddToCart", "CartDrawer", "Checkout", "OrderConfirmation"] as const;
