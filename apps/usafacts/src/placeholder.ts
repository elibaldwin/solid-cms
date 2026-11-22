import { deferred } from "@cms/solid";
import type { JSX } from "@solidjs/web";

/**
 * The component every imported one renders as: a placeholder that names it and shows its props. The view is loaded
 * when first drawn, as any component's is, so the config can be read without compiling it.
 */
export function placeholder(label: string, slots: readonly string[]) {
  return deferred(() =>
    import("./PlaceholderView").then((view) => ({
      default: (props: Record<string, unknown> & { id?: string; class?: string }): JSX.Element => view.drawPlaceholder(label, slots, props),
    })),
  );
}
