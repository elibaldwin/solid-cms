import { fieldsOf, itemOf, type AnyField, type Block, type CmsConfig } from "@cms/core";
import { deep, snapshot } from "solid-js";

// Validation reads a whole block or entry where reads are tracked, so that it runs again on any change. `deep` would
// subscribe to every record inside a JSON field too, thousands in a chart's data; but an edit, an undo, a redo and a
// reload each put a JSON value in place whole, so its own property is all that needs following (WIDE-2).

type Fields = Readonly<Record<string, AnyField>>;

const holdsJson = (field: AnyField | undefined): boolean => !!field && (field.kind === "json" || Object.values(fieldsOf(field) ?? {}).some(holdsJson) || holdsJson(itemOf(field)));

function follow(value: unknown, field: AnyField | undefined): void {
  if (value === null || typeof value !== "object" || field?.kind === "json") return;
  if (!holdsJson(field)) return void deep(value);
  const item = itemOf(field!);
  if (item) for (const each of value as unknown[]) follow(each, item);
  else followFields(value as Record<string, unknown>, fieldsOf(field!) ?? {});
}

function followFields(values: Record<string, unknown>, fields: Fields): void {
  for (const name of Object.keys(values)) follow(values[name], fields[name]);
}

function followBlock(config: CmsConfig, block: Block): void {
  const props = config.components.get(block.type)?.props ?? {};
  for (const [key, value] of Object.entries(block)) {
    if (key === "props") followFields(value as Record<string, unknown>, props);
    else if (key === "slots") for (const children of Object.values(value as Record<string, Block[]>)) for (const child of children) followBlock(config, child);
    else if (value !== null && typeof value === "object") deep(value);
  }
}

/** A block as plain data, its every change followed but for the inside of its JSON fields. */
export function followedBlock(config: CmsConfig, block: Block): Block {
  followBlock(config, block);
  return snapshot(block);
}

/** An entry's values as plain data, followed as `followedBlock` follows a block's. */
export function followedFields(values: Record<string, unknown>, fields: Fields): Record<string, unknown> {
  followFields(values, fields);
  return snapshot(values);
}
