import { publicHref } from "../../links";
import { editable } from "@cms/solid/edit";

/**
 * A button that takes the reader to a section of the page: a link to its anchor, so it needs no script. A floating one
 * stays at the bottom of the screen as the page scrolls; the live site's hiding it once the section shows is left out.
 */
export default function AnchorScrollButton(props: { label?: string; anchorId?: string; floating?: boolean; style?: string; id?: string; class?: string }) {
  return (
    <a
      id={props.id}
      class={["uf-jump", props.class]}
      href={publicHref(props.anchorId ? `#${props.anchorId}` : undefined)}
      data-style={props.style === "secondary" ? "secondary" : "primary"}
      data-floating={props.floating ? "" : undefined}
      data-cms-edit={editable("label")}
    >
      {props.label || "Jump to section"}
    </a>
  );
}
