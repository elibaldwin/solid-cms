/**
 * Elements that take a type style without a class of their own (SHARE-1): rich text's own elements and what a stored
 * style draws. Each is listed under its style and gets it in the type stylesheet (css.ts), the only one that reads
 * the type tokens.
 */
export const typeUses: Readonly<Record<string, readonly string[]>> = {};
