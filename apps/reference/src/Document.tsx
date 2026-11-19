import { HydrationScript } from "@solidjs/web";
import { For, Show, type ParentProps } from "solid-js";

/** The HTML shell. A page with no interactive blocks gets no scripts at all. */
export default function Document(
  props: ParentProps<{
    title: string;
    description?: string;
    css?: string;
    clientEntry?: string;
    /** Stylesheet URLs to link. */
    stylesheets?: string[];
    /** A class and custom properties for the root element: the editor's screens use them for their theme. */
    rootClass?: string;
    rootStyle?: Record<string, string>;
  }>,
) {
  return (
    <html lang="en" class={props.rootClass} style={props.rootStyle}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="data:," />
        <title>{props.title}</title>
        <Show when={props.description}>
          <meta name="description" content={props.description} />
        </Show>
        <For each={props.stylesheets}>{(href) => <link rel="stylesheet" href={href} />}</For>
        <Show when={props.css}>
          <style id="cms-styles">{props.css}</style>
        </Show>
        <Show when={props.clientEntry}>
          <HydrationScript />
          <script type="module" async src={props.clientEntry} />
        </Show>
      </head>
      <body>{props.children}</body>
    </html>
  );
}
