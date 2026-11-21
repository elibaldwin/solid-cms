import type { JSX } from "@solidjs/web";
import { createContext, useContext, type Component } from "solid-js";

/** What a site's layout draws around a page, as whoever renders it supplies them: the server, or the editor's preview. */
export interface LayoutParts {
  Region: Component<{ name: string }>;
  Page: Component<{ fallback?: JSX.Element }>;
}

/** A site's layout component (PREVIEW-1): one component, drawn on the server around a published page and in the editor's preview. */
export type Layout = Component<Record<string, never>>;

export const LayoutContext = createContext<LayoutParts | null>(null);

const partsOf = (): LayoutParts => {
  const parts = useContext(LayoutContext);
  if (!parts) throw new Error("<Region> and <Page> are drawn inside the site's layout: the App the renderer draws, or the editor's preview.");
  return parts;
};

/** A layout region's blocks (LAYOUT-1): its published ones on the site, and in the editor's preview the region, editable in place. */
export function Region(props: { name: string }): JSX.Element {
  const parts = partsOf();
  return <parts.Region name={props.name} />;
}

/** The page: the app's PageView around its blocks, or `fallback` where nothing is published. */
export function Page(props: { fallback?: JSX.Element }): JSX.Element {
  const parts = partsOf();
  return <parts.Page fallback={props.fallback} />;
}
