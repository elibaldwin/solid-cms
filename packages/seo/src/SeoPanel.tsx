import type { EditorContext } from "@cms/editor";
import { Badge } from "@cms/ui";
import { Show } from "solid-js";
import "./seo.css";

const TITLE_LIMIT = 60;

/** How the page would look as a search result, built from the editor's own design system. */
export default function SeoPanel(props: EditorContext) {
  const title = () => String(props.fields.seoTitle || props.fields.title || "");
  const description = () => String(props.fields.seoDescription || "");
  return (
    <div class="seo-preview">
      <p class="seo-preview-url cms-mono">
        {location.host}
        {String(props.fields.path ?? "")}
      </p>
      <p class="seo-preview-title" data-testid="seo-title">
        {title()}
      </p>
      <p class="cms-muted" data-testid="seo-description">
        {description() || "No description yet."}
      </p>
      <Badge tone={title().length > TITLE_LIMIT ? "warning" : "neutral"}>
        {title().length} / {TITLE_LIMIT} characters{title().length > TITLE_LIMIT ? ", which will be cut off" : ""}
      </Badge>
      <Show when={props.fields.seoNoindex === true}>
        <Badge tone="warning">Hidden from search engines</Badge>
      </Show>
    </div>
  );
}
