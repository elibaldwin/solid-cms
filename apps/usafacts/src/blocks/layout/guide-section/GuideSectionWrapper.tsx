import { editable } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { sectionAnchor } from "../../../shared/anchor";

/** One section of a guide: its title, what it covers, and its cards. The guide's "Jump to" list links to it. */
export default function GuideSectionWrapper(props: { title?: string; description?: string; id?: string; class?: string; children?: JSX.Element }) {
  return (
    <section id={sectionAnchor(props.id, props.title)} class={["uf-guide-section", props.class]}>
      <h2 class="uf-guide-section-title display-2" data-cms-edit={editable("title")}>
        {props.title}
      </h2>
      <p class="uf-guide-section-description body-lg" data-cms-edit={editable("description")}>
        {props.description}
      </p>
      <div class="uf-guide-section-items">{props.children}</div>
    </section>
  );
}
