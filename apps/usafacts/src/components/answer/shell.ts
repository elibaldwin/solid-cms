import { createContext, useContext } from "solid-js";

export interface PageLink {
  title: string;
  url: string;
}

/** What an answer page's or an explainer's shell tells its blocks (SHELL-2, SHELL-3): the page's title, and the trail above it. */
export interface Shell {
  title?: string;
  /** The title as the site stored it, with the picked part in a span the picker takes (PICK-1, PICK-2). */
  titleHtml?: string;
  trail: readonly PageLink[];
  /** When the page's data was last updated: its own date if it has one, else its newest dataset's. */
  updated?: string;
}

export const ShellContext = createContext<Shell>({ trail: [] });
export const useShell = () => useContext(ShellContext);
