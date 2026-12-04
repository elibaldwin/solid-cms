import { editable, isEditing, useSelected } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { lookOf } from "../../../components/button/look";
import { Icon } from "../../../icons/Icon";

/**
 * Blocks hidden until the reader asks for them, the toggle under them saying which way it goes: a disclosure element,
 * so no script. As a text button or a button in the site's styles. In the editor it is open while it or a block in it is
 * selected (SHEET-2).
 */
export default function CollapsibleSection(props: {
  expandText?: string;
  collapseText?: string;
  buttonType?: string;
  size?: string;
  color?: string;
  fill?: boolean;
  children?: JSX.Element;
  id?: string;
  class?: string;
}) {
  const button = () => props.buttonType === "Button";
  const selected = useSelected();
  return (
    <details id={props.id} class={["uf-collapsible", props.class]} open={selected() || undefined}>
      <summary
        class={button() ? "uf-btn cta-text uf-collapsible-toggle" : "uf-collapsible-toggle body-bold-lg"}
        data-look={button() ? lookOf({ fill: props.fill, color: props.color }) : undefined}
        data-size={button() && props.size === "Small" ? "small" : undefined}
        onClick={(event) => isEditing() && event.preventDefault()}
      >
        <span class="uf-collapsible-expand" data-cms-edit={editable("expandText")}>
          {props.expandText}
        </span>
        <span class="uf-collapsible-collapse" data-cms-edit={editable("collapseText")}>
          {props.collapseText}
        </span>
        <Icon name="arrow-down-full" class="uf-btn-icon" />
      </summary>
      <div class="uf-collapsible-body">{props.children}</div>
    </details>
  );
}
