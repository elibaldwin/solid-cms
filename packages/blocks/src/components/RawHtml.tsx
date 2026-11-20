import { isServer } from "@solidjs/web";
import { Show } from "solid-js";
import { rawHtmlPolicy } from "../rawHtml";

/**
 * Markup that can't be modelled, kept as it was (FIELD-4). On a published page it is written out only when the host
 * allows raw HTML. In the editor's preview it never runs: its source is shown instead, as text.
 */
export default function RawHtml(props: { html: string; id?: string; class?: string }) {
  return (
    <Show
      when={isServer}
      fallback={
        <div id={props.id} class={["cms-raw-html", props.class]} data-cms-raw-html="">
          <p>Raw HTML, shown as its source. It runs only on the published page, if the site allows it.</p>
          <pre>
            <code>{props.html}</code>
          </pre>
        </div>
      }
    >
      <Show when={rawHtmlPolicy.allow}>
        <div
          id={props.id}
          class={props.class}
          // The point of this block, and only when the host has chosen it with allowRawHtml.
          // oxlint-disable-next-line solid/no-innerhtml
          innerHTML={props.html}
        />
      </Show>
    </Show>
  );
}
