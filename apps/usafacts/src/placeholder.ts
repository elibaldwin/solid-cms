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

/** The placeholders' look: a labelled, dashed box, plain enough to read as a stand-in. */
export const placeholderCss = `.cms-placeholder{border:1px dashed #9ca3af;border-radius:6px;padding:.5rem .75rem;margin:.5rem 0;font:14px/1.4 system-ui,sans-serif}
.cms-placeholder-name{margin:0 0 .25rem;font-weight:600}
.cms-placeholder dl{display:grid;grid-template-columns:max-content 1fr;gap:.125rem .75rem;margin:0}
.cms-placeholder dt{color:#6b7280}
.cms-placeholder dd{margin:0;overflow-wrap:anywhere}`;
