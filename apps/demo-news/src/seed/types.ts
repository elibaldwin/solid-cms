/** An article as the seed writes it: text with [[slug|links]] to other articles of its section. */
export interface ArticleSeed {
  slug: string;
  title: string;
  dek: string;
  authors: string[];
  tags: string[];
  /** Local time in Wrenmouth, which keeps UTC in winter. */
  date: string;
  body: string[];
  quote?: { text: string; by: string };
  updateNote?: string;
  related?: string[];
}
