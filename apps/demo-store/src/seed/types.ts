/** A product as the seed writes it. Its price and stock are the commerce service's, seeded from `price`. */
export interface ProductSeed {
  slug: string;
  title: string;
  collection: string;
  tagline: string;
  description: string[];
  specs: { label: string; value: string }[];
  options: { name: string; values: string[] }[];
  price: number;
  weight: number;
  activity: "hiking" | "camping" | "climbing" | "everyday";
  released: string;
  completeTheLook: string[];
}

export interface StorySeed {
  slug: string;
  title: string;
  dek: string;
  author: string;
  date: string;
  body: string[];
  quote?: { text: string; by: string };
  collections: string[];
}

export interface CampaignSeed {
  slug: string;
  title: string;
  headline: string;
  intro: string;
  sections: { heading: string; text: string; collection: string }[];
  closing: string;
}
