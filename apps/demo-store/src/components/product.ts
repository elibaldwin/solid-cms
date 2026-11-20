import type { ImageAsset } from "@cms/solid/image";
import type { Offer } from "../cart/offer";

/** A product as cards and grids show it. */
export interface ProductTeaser {
  id: string;
  title: string;
  path: string;
  tagline?: string;
  offer?: Offer | null;
  gallery?: ImageAsset[];
}
