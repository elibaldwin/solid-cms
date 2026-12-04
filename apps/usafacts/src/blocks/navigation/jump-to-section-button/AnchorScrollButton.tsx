import { publicHref } from "../../../shared/links";
import { editable } from "@cms/solid/edit";

/**
 * A button that takes the reader to a section of the page: a link to its anchor, so it needs no script. A floating one
 * stays at the bottom of the screen as the page scrolls; the live site's hiding it once the section shows is left out.
 */
export default function AnchorScrollButton(props: { label?: string; anchorId?: string; floating?: boolean; style?: string; id?: string; class?: string }) {
  return (
    <a
      id={props.id}
      class={["uf-btn cta-text uf-anchor-jump", props.class]}
      data-look={props.style === "secondary" ? "outline" : undefined}
      href={publicHref(props.anchorId ? `#${props.anchorId}` : undefined)}
      data-floating={props.floating ? "" : undefined}
      data-cms-edit={editable("label")}
    >
      {props.label || "Jump to section"}
    </a>
  );
}
