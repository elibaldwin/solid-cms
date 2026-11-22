import { createContext, useContext } from "solid-js";

export interface PageLink {
  title: string;
  url: string;
}

/** What an answer page's shell tells its blocks (SHELL-2): the page's title, and the trail above it. */
export interface Shell {
  title?: string;
  /** The title as the site stored it, with the place in a span the location picker takes (PICK-1). */
  titleHtml?: string;
  trail: readonly PageLink[];
}

export const ShellContext = createContext<Shell>({ trail: [] });
export const useShell = () => useContext(ShellContext);
