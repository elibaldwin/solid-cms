import { createContext, useContext } from "solid-js";
export { scriptJson } from "./islands";

/** Where the page is served: the request's origin and path on the server, the window's in a browser (LD-3). */
export interface Site {
  origin: string;
  path: string;
}
export const SiteContext = createContext<Site | null>(null);
export const useSite = (): Site | undefined => useContext(SiteContext) ?? (typeof location === "undefined" ? undefined : { origin: location.origin, path: location.pathname });
