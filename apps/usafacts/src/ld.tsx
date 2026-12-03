import { scriptJson, useSite } from "@cms/solid/site";
import { Show } from "solid-js";

/** The address pages are published at, as the head writes them; else the one the page is served from. */
function origin(): string | undefined {
  const configured = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.CMS_PUBLIC_ORIGIN;
  return configured?.replace(/\/+$/, "") || useSite()?.origin;
}

const absolute = (url: string, base: string) => (/^https?:\/\//i.test(url) ? url : `${base}${url.startsWith("/") ? url : `/${url}`}`);

/** Structured data written where the component that owns it is drawn, as the live site's components do. */
export function JsonLd(props: { data: object | undefined }) {
  return <Show when={props.data}>{(data) => <script type="application/ld+json">{scriptJson(data())}</script>}</Show>;
}

export interface Crumb {
  title: string;
  url?: string;
}

/**
 * LD-3: the trail as a BreadcrumbList, as live's Breadcrumb component writes it: Home, each page drawn in the trail, and
 * the current page, with its address when it has one; each with its position and full address.
 */
export function BreadcrumbLd(props: { trail: readonly Crumb[]; current?: Crumb }) {
  const base = origin();
  const data = () => {
    if (!base) return undefined;
    const items = [{ title: "Home", url: "/" }, ...props.trail, ...(props.current?.title ? [props.current] : [])];
    return {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.title, ...(item.url ? { item: absolute(item.url, base) } : {}) })),
    };
  };
  return <JsonLd data={data()} />;
}

/** The page's own address, for a trail that ends with it. */
export const currentPath = (): string | undefined => useSite()?.path;

/**
 * LD-3: a chart's data as a Dataset, as live's chart wrapper writes it: only for a CSV address it was given, when its
 * title and subtitle together run to 50 characters or more; the CSV as a DataDownload, and each source's agency once.
 */
export function DatasetLd(props: { title?: string; subtitle?: string; csv?: string; agencies: readonly string[] }) {
  const base = origin();
  const data = () => {
    // As live's: the title and subtitle as they were typed, spaces and all.
    const description = [props.title, props.subtitle].filter((part) => part?.trim()).join(" ");
    const csv = props.csv?.trim();
    if (!base || !csv || !props.title?.trim() || description.length < 50) return undefined;
    return {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: props.title,
      description,
      distribution: { "@type": "DataDownload", contentUrl: absolute(csv, base), encodingFormat: "text/csv" },
      creator: [...new Set(props.agencies)].map((name) => ({ "@type": "Organization", name })),
    };
  };
  return <JsonLd data={data()} />;
}
