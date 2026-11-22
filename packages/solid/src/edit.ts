let editing = false;

/** Turned on by the editor preview. Nothing else calls this, so everywhere else `editable` returns undefined. */
export function setEditing(on: boolean): void {
  editing = on;
}

/** Whether this is the editor's preview: a stand-in a reader shouldn't see can show itself there (COVER-3). */
export function isEditing(): boolean {
  return editing;
}

/**
 * Marks the element that renders a text or rich text prop, so the editor can edit it in place:
 *
 *   <h1 data-cms-edit={editable("title")}>{props.title}</h1>
 *
 * In production it returns undefined, and the attribute is not rendered at all.
 */
export function editable(prop: string): string | undefined {
  return editing ? prop : undefined;
}
