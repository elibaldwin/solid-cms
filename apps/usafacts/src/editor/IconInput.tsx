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
 * stays as it is, and a text field takes one typed too; a choice field offers its choices only (AUDIT-3).
 */
export default function IconInput(props: FieldInputProps) {
  const choices = () => (props.field.kind === "select" ? (props.field as unknown as { choices: readonly string[] }).choices : undefined);
  const options = () => choices()?.map((name) => iconOptions.find((option) => option.value === name) ?? { value: name, label: name }) ?? iconOptions;
  return (
    <Combobox
      label={props.label}
      value={typeof props.value === "string" && props.value ? props.value : undefined}
      onChange={(value) => props.onChange(value.trim() ? value.trim() : undefined)}
      options={options()}
      allowCustom={!choices()}
      placeholder="Search the icons"
      emptyText="No icon has that name"
      invalid={Boolean(props.issue)}
    />
  );
}
