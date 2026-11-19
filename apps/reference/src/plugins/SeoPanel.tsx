import type { EditorContext } from "@cms/editor";

const TITLE_LIMIT = 60;

export default function SeoPanel(props: EditorContext) {
  const title = () => String(props.fields.seoTitle || props.fields.title || "");
  const description = () => String(props.fields.seoDescription || "");
  return (
    <div style={{ border: "1px solid #e5e7eb", "border-radius": "6px", padding: "8px" }}>
      <p style={{ margin: "0", color: "#15803d", "font-size": "12px" }}>example.com{String(props.fields.path ?? "")}</p>
      <p style={{ margin: "2px 0", color: "#1d4ed8", "font-size": "16px" }} data-testid="seo-title">
        {title()}
      </p>
      <p style={{ margin: "0", color: "#4b5563" }} data-testid="seo-description">
        {description() || "No description yet."}
      </p>
      <small>
        {title().length} / {TITLE_LIMIT} characters{title().length > TITLE_LIMIT ? ", which will be cut off" : ""}
      </small>
    </div>
  );
}
