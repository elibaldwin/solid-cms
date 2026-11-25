/**
 * The app's settings, read from the environment by Vite at build time (dev: as it runs), on the server and in the browser alike, so the editor's preview draws what the page draws. Each stands for a flag the live site keeps, and is off as
 * the live site has it, so this site shows what production shows (DECISIONS 0156).
 */
export const settings = {
  /**
   * The guides that include an answer page: its "Appears in" list and the guide in its trail (SHELL-2). The live
   * site's parent guides are behind PARENT_GUIDES_ENABLED, off in production. On with VITE_USAFACTS_PARENT_GUIDES=on.
   */
  parentGuides: () => import.meta.env.VITE_USAFACTS_PARENT_GUIDES === "on",
  /**
   * The chart's "Ask the data" entry (PCMEntry). The live site draws it only where its PostHog flag
   * PCM_ENTRY_CHART_FEATURE_FLAG is set to false for the reader; with no flag service answering, as for every reader
   * here, it draws nothing. On with VITE_USAFACTS_PCM_ENTRY=on.
   */
  pcmEntry: () => import.meta.env.VITE_USAFACTS_PCM_ENTRY === "on",
};
