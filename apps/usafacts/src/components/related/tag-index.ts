/** What a tag's index says when its entry has no description, as live's. */
export const TAG_INDEX_DESCRIPTION = "Fact-based answers to the questions we've all been asking and in depth analysis of trending topics";

/** A tag's index's title, made from its tag as live's: "amendments" is "Amendments articles". */
export const tagIndexTitle = (tag: string) => {
  const words = tag.replace(/-/g, " ").trim();
  return words ? `${words.charAt(0).toUpperCase()}${words.slice(1)} articles` : "Articles";
};

export const tagOf = (fields: Record<string, unknown>) => (Array.isArray(fields.categoryTag) && typeof fields.categoryTag[0] === "string" ? fields.categoryTag[0] : "");
