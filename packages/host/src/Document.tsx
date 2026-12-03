import { HydrationScript } from "@solidjs/web";
import { For, Show, type ParentProps } from "solid-js";

/** One of a site's icon links: a favicon, a touch icon, a mask icon with its color. */
export interface IconLink {
  rel: string;
  href: string;
  type?: string;
  sizes?: string;
  color?: string;
}

/** The HTML shell. A page with no interactive blocks gets no scripts at all. */
export default function Document(
  props: ParentProps<{
    title: string;
    description?: string;
    /** The page's address as search engines should list it, its robots directive and Open Graph properties. */
    canonical?: string | undefined;
    robots?: string | undefined;
    openGraph?: Readonly<Record<string, string>> | undefined;
    /** Twitter's card tags, and structured data, each item its own JSON-LD script. */
    twitter?: Readonly<Record<string, string>> | undefined;
    jsonLd?: readonly unknown[] | undefined;
    css?: string;
    /** The styles of the blocks the layout draws around the page: a header or footer fragment's. */
    layoutCss?: string;
    /** The site's own stylesheet, small enough to travel in the page. */
    baseCss?: string;
    clientEntry?: string;
    /** Stylesheet URLs to link. */
    stylesheets?: string[];
    /** A class and custom properties for the root element: the editor's screens use them for their theme. */
    rootClass?: string;
    rootStyle?: Record<string, string>;
    /** Attributes for the root element: the site's color-scheme switch, when a draft link asks for a scheme. */
    rootAttributes?: Record<string, string>;
    /** The color schemes the page supports. The browser's own surfaces (canvas, form controls) follow. */
    colorSchemes?: string;
    /** The schemes for a reader without scripts, when the head's script declares the reader's own. */
    colorSchemesFallback?: string;
    /** Holds the first paint until the whole page has arrived, so no frame shows an empty or half-styled page. */
    complete?: boolean;
    /** A script the head runs before the page first paints: the reader's own color scheme, for one. */
    headScript?: string;
    /** Font files the page needs at once, fetched before the stylesheet asks for them. */
    preload?: readonly string[];
    /** The page's icon, or the site's set of icon links. None by default, so the browser doesn't ask for one. */
    icon?: string | readonly IconLink[];
    lang?: string;
    /** Values from the server for script, each a `cms:<name>` meta tag (the preview's, from `previewValues`). */
    values?: Readonly<Record<string, string | undefined>> | undefined;
  }>,
) {
  return (
    <html lang={props.lang ?? "en"} class={props.rootClass} style={props.rootStyle} {...(props.rootAttributes ?? {})}>
      <head>
        <meta charset="utf-8" />
        <Show when={props.complete}>
          <link rel="expect" href="#cms-end" blocking="render" />
        </Show>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <For each={typeof props.icon === "object" ? props.icon : [{ rel: "icon", href: props.icon ?? "data:," }]}>
          {(link) => <link rel={link.rel} href={link.href} type={link.type} sizes={link.sizes} color={link.color} />}
        </For>
        <For each={props.preload}>{(href) => <link rel="preload" href={href} as="font" type="font/woff2" crossorigin="anonymous" />}</For>
        <Show when={props.colorSchemes}>
          <meta name="color-scheme" content={props.colorSchemes} />
        </Show>
        <Show when={props.colorSchemesFallback}>
          <noscript>
            <meta name="color-scheme" content={props.colorSchemesFallback} />
          </noscript>
        </Show>
        <Show when={props.headScript}>
          <script>{props.headScript}</script>
        </Show>
        <title>{props.title}</title>
        <For each={Object.entries(props.values ?? {}).filter((entry): entry is [string, string] => Boolean(entry[1]))}>{([name, content]) => <meta name={`cms:${name}`} content={content} />}</For>
        <Show when={props.description}>
          <meta name="description" content={props.description} />
        </Show>
        <Show when={props.canonical}>
          <link rel="canonical" href={props.canonical} />
        </Show>
        <Show when={props.robots}>
          <meta name="robots" content={props.robots} />
        </Show>
        <For each={Object.entries(props.openGraph ?? {})}>{([property, content]) => <meta property={property} content={content} />}</For>
        <For each={Object.entries(props.twitter ?? {})}>{([name, content]) => <meta name={name} content={content} />}</For>
        {/* JSON written as text, with "<", ">" and "&" as escapes JSON reads back: the markup escapes none of it, and no value can end the script. */}
        <For each={props.jsonLd ?? []}>{(item) => <script type="application/ld+json">{JSON.stringify(item).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")}</script>}</For>
        <For each={props.stylesheets}>{(href) => <link rel="stylesheet" href={href} />}</For>
        <Show when={props.baseCss}>
          <style>{props.baseCss}</style>
        </Show>
        <Show when={props.css}>
          <style id="cms-styles">{props.css}</style>
        </Show>
        <Show when={props.layoutCss}>
          <style id="cms-layout-styles">{props.layoutCss}</style>
        </Show>
        <Show when={props.clientEntry}>
          <HydrationScript />
          <script type="module" async src={props.clientEntry} id="cms-entry" />
        </Show>
      </head>
      <body>
        {props.children}
        <Show when={props.complete}>
          <span id="cms-end" hidden />
        </Show>
      </body>
    </html>
  );
}
