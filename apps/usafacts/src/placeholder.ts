import { deferred } from "@cms/solid";
import { isEditing } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";

/**
 * The component an imported one renders as until it has a view: in the editor, a placeholder that names it and shows
 * its props; on a public page, only its children, and nothing of its own (COVER-3). The view is loaded when first
 * drawn, as any component's is, so the config can be read without compiling it.
 */
export function placeholder(label: string, slots: readonly string[]) {
  const view = deferred(() =>
    import("./PlaceholderView").then((view) => ({
      default: (props: Record<string, unknown> & { id?: string; class?: string }): JSX.Element => (isEditing() ? view.drawPlaceholder(label, slots, props) : view.drawChildren(slots, props)),
    })),
  );
  placeholders.add(view);
  return view;
}

/** Every view placeholder() made: a component whose view is one of these isn't drawn yet (COVER-1). */
export const placeholders = new WeakSet<object>();

/** The placeholders' look: a labelled, dashed box, plain enough to read as a stand-in. */
export const placeholderCss = `.cms-placeholder{border:1px dashed #9ca3af;border-radius:6px;padding:.5rem .75rem;margin:.5rem 0;font:14px/1.4 system-ui,sans-serif}
.cms-placeholder-name{margin:0 0 .25rem;font-weight:600}
.cms-placeholder dl{display:grid;grid-template-columns:max-content 1fr;gap:.125rem .75rem;margin:0}
.cms-placeholder dt{color:#6b7280}
.cms-placeholder dd{margin:0;overflow-wrap:anywhere}`;
