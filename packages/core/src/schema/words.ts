/** The words of a list's search, each looked for on its own (CHOOSE-5). */
export const searchWords = (text: string | undefined): string[] => (text ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);

/** Whether every word is in one or another of the texts, in any order. */
export const hasEveryWord = (texts: readonly (string | null | undefined)[], words: readonly string[]): boolean => {
  const lowered = texts.map((text) => (text ?? "").toLowerCase());
  return words.every((word) => lowered.some((text) => text.includes(word)));
};

/** A word as a LIKE pattern that finds it anywhere. */
export const likeWord = (word: string): string => `%${word.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
