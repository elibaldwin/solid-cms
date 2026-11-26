import type { FieldInputProps } from "@cms/editor";
import { Combobox, type ComboboxOption } from "@cms/ui";
import { iconNameOf } from "../icons/set";

// The set's files, read when the input first shows: the editor's own chunk, not the site's.
const files = import.meta.glob<string>("../icons/svg/*.svg", { query: "?raw", import: "default", eager: true });

/** Every icon of the set, by name, each with its picture. */
export const iconOptions: readonly ComboboxOption[] = Object.entries(files)
  .map(([path, svg]) => ({ value: iconNameOf(path), label: iconNameOf(path), picture: `data:image/svg+xml,${encodeURIComponent(svg)}` }))
  .sort((a, b) => a.label.localeCompare(b.label));

/**
 * An icon field as a list of the set to search, each icon by its name and picture (ICON-5). A stored name the set lacks
 * stays as it is, and can be typed too.
 */
export default function IconInput(props: FieldInputProps) {
  return (
    <Combobox
      label={props.label}
      value={typeof props.value === "string" && props.value ? props.value : undefined}
      onChange={(value) => props.onChange(value.trim() ? value.trim() : undefined)}
      options={iconOptions}
      allowCustom
      placeholder="Search the icons"
      emptyText="No icon has that name"
      invalid={Boolean(props.issue)}
    />
  );
}
