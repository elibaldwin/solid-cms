import { lazy } from "solid-js";

/** The interactive components, by registered name, each loaded on demand. The client entry imports this, not the config. */
export const islands = {
  ProductGallery: lazy(() => import("./components/ProductGallery")),
  VariantPicker: lazy(() => import("./components/VariantPicker")),
  AddToCart: lazy(() => import("./components/AddToCart")),
  CartDrawer: lazy(() => import("./components/CartDrawer")),
  Checkout: lazy(() => import("./components/Checkout")),
  OrderConfirmation: lazy(() => import("./components/OrderConfirmation")),
  SchemeToggle: lazy(() => import("./components/SchemeToggle")),
};
