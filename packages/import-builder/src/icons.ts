/**
 * The css.gg icons a Builder site names as a component's image (its registry's `image`, an address on a CDN), each
 * with the nearest icon in the editor's own set (Lucide, by its export name). No icon file is fetched (INSERT-2).
 * A name with no near match isn't listed: the component keeps the editor's default icon.
 */
export const CSS_GG_ICONS: Readonly<Record<string, string>> = {
  "align-left": "TextAlignStart",
  "arrow-down": "ArrowDown",
  "arrow-right-r": "SquareArrowRight",
  "arrow-top-right-r": "SquareArrowUpRight",
  "arrows-expand-down-right": "MoveDownRight",
  "arrows-merge-alt-v": "FoldVertical",
  "arrows-shrink-h": "FoldHorizontal",
  "attribution": "Award",
  "border-bottom": "PanelBottom",
  "border-style-dotted": "Ellipsis",
  "border-style-solid": "Minus",
  "brackets": "Brackets",
  "calendar": "Calendar",
  "carousel": "GalleryHorizontal",
  "chart": "ChartColumn",
  "clipboard": "Clipboard",
  "code-climate": "Mountain",
  "copy": "Copy",
  "display-fullwidth": "RectangleHorizontal",
  "display-grid": "LayoutGrid",
  "dock-bottom": "PanelBottom",
  "feed": "Rss",
  "file-document": "FileText",
  "folder": "Folder",
  "format-heading": "Heading",
  "format-line-height": "ListCollapse",
  "format-text": "Type",
  "hashtag": "Hash",
  "home-alt": "House",
  "image": "Image",
  "info": "Info",
  "list": "List",
  "mail": "Mail",
  "menu-left-alt": "TextAlignStart",
  "notes": "NotebookText",
  "pin": "MapPin",
  "play-button-o": "CirclePlay",
  "play-button-r": "SquarePlay",
  "push-chevron-down": "ArrowDownToLine",
  "quote": "Quote",
  "ratio": "Ratio",
  "row-first": "PanelTop",
  "sand-clock": "Hourglass",
  "scroll-v": "MoveVertical",
  "search": "Search",
  "shape-circle": "Circle",
  "shape-square": "Square",
  "shape-zigzag": "Activity",
  "sidebar-right": "PanelRight",
  "software-download": "Download",
  "square": "Square",
  "sync": "RefreshCw",
  "toggle-square-off": "ToggleLeft",
  "trending": "TrendingUp",
  "ui-kit": "LayoutDashboard",
  "view-cols": "Columns3",
  "view-day": "Rows3",
  "view-grid": "Grid2x2",
  "website": "AppWindow",
};

/** The css.gg icon an image address names, if it is one. */
export function cssGgName(image: unknown): string | undefined {
  if (typeof image !== "string") return undefined;
  return /css\.gg@[^/]+\/icons\/svg\/([a-z0-9-]+)\.svg/.exec(image)?.[1];
}

/** The editor's icon for a component's image, by its export name from `@cms/ui/icons`. */
export function editorIconFor(image: unknown): string | undefined {
  const name = cssGgName(image);
  return name === undefined ? undefined : CSS_GG_ICONS[name];
}
