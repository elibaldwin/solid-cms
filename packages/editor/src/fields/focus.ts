/**
 * Brings the input for a field into view and focuses it, by the path its FieldInput was given ("title",
 * "items.0.name"). Returns false when no such field is on screen.
 */
export function focusField(path: string, within: ParentNode = document): boolean {
  const field = within.querySelector(`[data-field-path="${CSS.escape(path)}"]`);
  const control = field?.querySelector<HTMLElement>("input, textarea, select, [contenteditable=true], button");
  if (!field || !control) return false;
  field.scrollIntoView({ block: "center" });
  control.focus();
  return true;
}
