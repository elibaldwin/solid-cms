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
