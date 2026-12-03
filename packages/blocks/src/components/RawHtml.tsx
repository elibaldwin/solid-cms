import { isServer } from "@solidjs/web";
import { createMemo, createSignal, onCleanup, Show } from "solid-js";
import { rawHtmlPolicy, sanitizeHtml, wouldRun } from "../rawHtml";

/**
 * Markup that can't be modelled, kept as it was (FIELD-4). On a published page it is written out only when the host
 * allows raw HTML, and with a list of hosts, only what loads from them (QUIET-2). The editor's preview draws it as the
 * page does (RAW-1); what the page would run runs there only in a frame with no address of its own, which can't reach
 * the editor's session.
 */
export default function RawHtml(props: { html: string; id?: string; class?: string }) {
  return (
    <Show when={isServer} fallback={<PreviewRawHtml {...props} />}>
      <Show when={rawHtmlPolicy.allow}>
        <div
          id={props.id}
          class={props.class}
          data-raw-html=""
          // The point of this block, and only when the host has chosen it with allowRawHtml.
          // oxlint-disable-next-line solid/no-innerhtml
          innerHTML={rawHtmlPolicy.hosts ? sanitizeHtml(props.html, rawHtmlPolicy.hosts) : props.html}
        />
      </Show>
    </Show>
  );
}

/** The page's markup, in the editor's preview: written in place when nothing in it runs, else in a sandboxed frame. */
function PreviewRawHtml(props: { html: string; id?: string; class?: string }) {
  const markup = createMemo(() => (rawHtmlPolicy.hosts ? sanitizeHtml(props.html ?? "", rawHtmlPolicy.hosts) : (props.html ?? "")));
  // Written in place, a script set as markup doesn't run; with a list, the rules have left only scripts from its hosts.
  const runs = createMemo(() => (rawHtmlPolicy.hosts ? /<script\b/i.test(markup()) : wouldRun(markup())));
  return (
    <Show
      when={rawHtmlPolicy.allow}
      fallback={
        <div id={props.id} class={["cms-raw-html", props.class]} data-cms-raw-html="">
          <p>Raw HTML isn't shown on this site's pages, so it isn't drawn here.</p>
        </div>
      }
    >
      <Show
        when={runs()}
        fallback={
          // The same markup the page writes, with nothing in it that runs.
          // oxlint-disable-next-line solid/no-innerhtml
          <div id={props.id} class={props.class} data-raw-html="" innerHTML={markup()} />
        }
      >
        <SandboxedHtml markup={markup()} id={props.id} class={props.class} />
      </Show>
    </Show>
  );
}

const SIZE = "cms-raw-html-height";

/** Markup whose scripts run in a frame with an opaque origin: no cookies, storage or page of the editor's to reach. */
function SandboxedHtml(props: { markup: string; id?: string; class?: string }) {
  let frame: HTMLIFrameElement | undefined;
  const [height, setHeight] = createSignal(0);
  const listen = (event: MessageEvent) => {
    if (event.source === frame?.contentWindow && typeof event.data?.[SIZE] === "number") setHeight(Math.ceil(event.data[SIZE]));
  };
  window.addEventListener("message", listen);
  onCleanup(() => window.removeEventListener("message", listen));
  // The page's styles come along, so the markup is drawn in the site's. Its fonts don't: a frame with no origin of its
  // own can't load them from this site, and falls back.
  const styles = () =>
    Array.from(document.styleSheets)
      .map((sheet) => {
        try {
          return `<style>${Array.from(sheet.cssRules, (rule) => (rule instanceof CSSFontFaceRule ? "" : rule.cssText)).join("\n")}</style>`;
        } catch {
          return sheet.href ? `<link rel="stylesheet" href="${sheet.href.replace(/"/g, "&quot;")}">` : "";
        }
      })
      .join("")
      .replace(/<\/style/gi, "<\\/style");
  const document_ = () =>
    `<!doctype html><html><head><meta charset="utf-8"><base target="_blank">${styles()}<style>html,body{margin:0;background:transparent}</style></head><body>${props.markup}<script>new ResizeObserver(()=>parent.postMessage({"${SIZE}":document.documentElement.scrollHeight},"*")).observe(document.documentElement)</script></body></html>`;
  return (
    <div id={props.id} class={props.class} data-raw-html="">
      <iframe
        ref={(element) => (frame = element)}
        class="cms-raw-html-frame"
        title="Raw HTML"
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
        srcdoc={document_()}
        style={{ height: `${height()}px` }}
      />
    </div>
  );
}
