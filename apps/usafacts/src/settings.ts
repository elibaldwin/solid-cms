import { isServer } from "@solidjs/web";

/**
 * The app's settings, read from its server's environment. Each stands for a flag the live site keeps, and is off as
 * the live site has it, so this site shows what production shows (DECISIONS 0156).
 */
export const settings = {
  /**
   * The guides that include an answer page: its "Appears in" list and the guide in its trail (SHELL-2). The live
   * site's parent guides are behind PARENT_GUIDES_ENABLED, off in production. On with USAFACTS_PARENT_GUIDES=on.
   */
  parentGuides: () => isServer && process.env.USAFACTS_PARENT_GUIDES === "on",
};
