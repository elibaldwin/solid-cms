import { products as lightAndWater } from "./content/products-light-and-tools-water";
import { products as packsAndOuterwear } from "./content/products-packs-outerwear";
import { products as shelterAndSleep } from "./content/products-shelter-sleep";
import { products as footwearAndKitchen } from "./content/products-footwear-camp-kitchen";
import type { ProductSeed } from "./types";

/** Every product Fernhill sells, in collection order. */
export const products: ProductSeed[] = [...shelterAndSleep, ...packsAndOuterwear, ...footwearAndKitchen, ...lightAndWater];

export const collections = [
  {
    "slug": "shelter",
    "name": "Tents & Shelter"
  },
  {
    "slug": "sleep",
    "name": "Sleep"
  },
  {
    "slug": "packs",
    "name": "Packs"
  },
  {
    "slug": "outerwear",
    "name": "Outerwear"
  },
  {
    "slug": "footwear",
    "name": "Footwear"
  },
  {
    "slug": "camp-kitchen",
    "name": "Camp Kitchen"
  },
  {
    "slug": "light-and-tools",
    "name": "Light & Tools"
  },
  {
    "slug": "water",
    "name": "Water"
  }
];
