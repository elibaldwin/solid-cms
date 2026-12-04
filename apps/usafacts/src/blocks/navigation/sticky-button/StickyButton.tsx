import { editable, isEditing } from "@cms/solid/edit";
import { lookOf } from "../button/look";
import { publicHref } from "../../../shared/links";

/**
 * A button held at the bottom of the screen, to another page or to a section of this one: a link to its anchor, so it
 * needs no script. The live site's hiding it once the section or the footer shows is left out. The editor draws it in
 * place.
 */
export default function StickyButton(props: {
  title?: string;
  url?: string;
  anchorId?: string;
  size?: string;
  style?: string;
  fullWidth?: boolean;
  variant?: string;
  id?: string;
  class?: string;
}) {
  const href = () => props.url?.trim() || (props.anchorId?.trim() ? `#${props.anchorId.trim()}` : undefined);
  return (
    <div id={props.id} class={["uf-sticky", props.class]} data-variant={props.variant === "fullWidth" ? "full" : undefined} data-editing={isEditing() ? "" : undefined}>
      <a
        class="uf-btn"
        data-look={lookOf({ style: props.style })}
        data-size={props.size === "Small" ? "small" : undefined}
        data-full={props.fullWidth === false ? undefined : ""}
        data-off={href() ? undefined : ""}
        href={publicHref(href())}
      >
        <span data-cms-edit={editable("title")}>{props.title}</span>
      </a>
    </div>
  );
}
