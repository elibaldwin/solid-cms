import { HydrationScript } from "@solidjs/web";
import { Show, type ParentProps } from "solid-js";

/** The HTML shell. A page with no interactive blocks gets no scripts at all. */
export default function Document(props: ParentProps<{ title: string; description?: string; css?: string; clientEntry?: string }>) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="data:," />
        <title>{props.title}</title>
        <Show when={props.description}>
          <meta name="description" content={props.description} />
        </Show>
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
