import { fieldsOf, isFileField, isImageField, itemOf, offered, type AnyField, type CmsConfig, type FieldMap } from "@cms/core";
import type { Analysis } from "./analyze";
import type { BuilderComponent, BuilderField, BuilderModel } from "./builder";
import type { GeneratedMapping } from "./generate";
import { choicesOf, ruleFor } from "./mapping";

/** What the audit compares (AUDIT-1). */
export type AuditKind = "input" | "choices" | "value" | "refused" | "undeclared" | "offer" | "unused";

export interface AuditDifference {
  /** Stable, so the config can accept it by name: "choices:BasicCard.numberColor", "offer:basic-page:+Box", … */
  readonly id: string;
  readonly kind: AuditKind;
  readonly text: string;
  readonly count?: number;
  /** The reason import.config.ts gives, when it accepts this one (AUDIT-2). */
  readonly accepted?: string;
}

export interface AuditReport {
  readonly differences: readonly AuditDifference[];
  readonly accepted: number;
  readonly notAccepted: number;
  /** Names in import.config.ts's accept list that match nothing any more. */
  readonly unusedAccepts: readonly string[];
}

/** What the content holds, read from the database: blocks per component, and the values of each choice field. */
export interface AuditFacts {
  readonly blocks: Readonly<Record<string, number>>;
  /** By "owner.path" (a type's or a component's, nested names dotted): each stored value and how often it is stored. */
  readonly values: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

export interface AuditInput {
  readonly registry: readonly (BuilderComponent & { models?: string[] })[];
  readonly models: readonly BuilderModel[];
  readonly config: Pick<CmsConfig, "types" | "pages" | "components" | "regions">;
  readonly mapping: Pick<GeneratedMapping, "models" | "components" | "renamed">;
  readonly analysis: Pick<Analysis, "undeclared" | "undeclaredOptions">;
  /** Read from the database after a load; without them the stored values and the unused components aren't compared. */
  readonly facts?: AuditFacts;
  /** After a load: by type, the entries a save refused, which the content facts can't show. */
  readonly refused?: Readonly<Record<string, number>>;
  /** Whether anything in the site's code reads a key, for the undeclared ones. */
  readonly reads?: (key: string) => boolean;
  /** Builder's own components it offers in every model (its raw HTML block): by Builder's name. */
  readonly builtIns?: readonly string[];
  /** import.config.ts's accept list: an id, or a pattern with *, and its reason. */
  readonly accept?: Readonly<Record<string, string>>;
}

const kindOf = (field: AnyField) => (isImageField(field) ? "image" : isFileField(field) ? "file" : field.kind);
/** Inputs declared more than once (one per condition) are one field, with every list of choices, as the generator makes them. */
const merged = (inputs: readonly BuilderField[]): BuilderField[] => {
  const byName = new Map<string, BuilderField>();
  for (const input of inputs) {
    const seen = byName.get(input.name);
    byName.set(input.name, seen ? { ...seen, enum: [...(seen.enum ?? []), ...(input.enum ?? [])], subFields: [...(seen.subFields ?? []), ...(input.subFields ?? [])] } : input);
  }
  return [...byName.values()];
};
const squash = (name: string) => name.toLowerCase().replace(/\s+/g, "");
const optionValue = (option: unknown) => String(typeof option === "object" && option !== null ? (option as { value?: unknown }).value : option);
const choicesHere = (field: AnyField): string[] | undefined =>
  (field.kind === "select" || field.kind === "multiSelect") && !(field as { from?: unknown }).from ? (field as unknown as { choices: readonly unknown[] }).choices.map(optionValue) : undefined;

/** The kinds a Builder input may have become here: the generator's rule, and what a hand-kept schema refines it to. */
function kindsFor(input: BuilderField): readonly string[] | "any" {
  if (choicesOf(input).length > 0) return input.type === "enumMultipleSelect" ? ["multiSelect"] : ["select", "multiSelect"];
  const { kind } = ruleFor(input.type);
  switch (kind) {
    case "text":
    case "multiline":
      return ["text", "multiline"];
    case "date":
    case "datetime":
      return ["date", "datetime"];
    case "image":
      return ["image", "file"];
    case "texts":
      return ["array", "multiSelect"];
    case "list":
      return ["array"];
    case "ref":
    case "model":
      return ["ref", "refs", "json", "text", "select"];
    case "json":
      return "any";
    default:
      return [kind];
  }
}

const matcher = (pattern: string) => new RegExp(`^${pattern.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);

/**
 * AUDIT-1: what the import made, against what Builder has: each input whose kind or choices differ, stored values
 * outside their choices, the keys the content carries that the schema doesn't declare, what Insert offers against
 * what Builder offers by page type, and components no block uses. AUDIT-2: each is accepted by name, with its reason,
 * or counted.
 */
export function audit(input: AuditInput): AuditReport {
  const { config, mapping } = input;
  const found: Omit<AuditDifference, "accepted">[] = [];
  const typeOf = (model: string) => mapping.models[model];

  // Inputs and fields: kind and choices, nested ones too, and the values stored outside the choices.
  const compare = (owner: string, path: string, builder: BuilderField, field: AnyField | undefined) => {
    if (!field) return;
    const kinds = kindsFor(builder);
    if (kinds !== "any" && !kinds.includes(kindOf(field))) found.push({ id: `input:${owner}.${path}`, kind: "input", text: `${owner}.${path} is ${kindOf(field)} here; Builder's ${builder.type}${choicesOf(builder).length > 0 ? " with choices" : ""} would be ${kinds.join(" or ")}` });
    const theirs = choicesOf(builder);
    const ours = choicesHere(field);
    if (theirs.length > 0 && ours) {
      const missing = theirs.filter((choice) => !ours.includes(choice));
      const extra = ours.filter((choice) => !theirs.includes(choice));
      if (missing.length > 0 || extra.length > 0)
        found.push({ id: `choices:${owner}.${path}`, kind: "choices", text: `${owner}.${path}: ${[missing.length > 0 ? `Builder's ${missing.map((each) => JSON.stringify(each)).join(", ")} missing here` : "", extra.length > 0 ? `${extra.map((each) => JSON.stringify(each)).join(", ")} only here` : ""].filter(Boolean).join("; ")}` });
    }
    const inner = fieldsOf(field) ?? (itemOf(field) ? fieldsOf(itemOf(field)!) : undefined);
    if (inner) for (const sub of merged(builder.subFields ?? [])) compare(owner, `${path}.${sub.name}`, sub, inner[sub.name]);
  };
  for (const component of input.registry) {
    const name = mapping.components[component.name] ?? component.name;
    const def = config.components.get(name);
    if (!def) continue;
    const renamed = mapping.renamed[component.name] ?? {};
    for (const each of merged(component.inputs ?? [])) {
      if (def.slots && (renamed[each.name] ?? each.name) in def.slots) continue;
      compare(name, renamed[each.name] ?? each.name, each, (def.props as FieldMap)[renamed[each.name] ?? each.name]);
    }
  }
  for (const model of input.models) {
    const type = typeOf(model.name);
    const def = type ? config.types.get(type) : undefined;
    if (!type || !def) continue;
    const renamed = mapping.renamed[model.name] ?? {};
    for (const field of merged(model.fields)) compare(type, renamed[field.name] ?? field.name, field, def.fields[renamed[field.name] ?? field.name]);
  }

  // Values stored outside their field's choices: kept by the load, and reported (AUDIT-3).
  const choiceFields = new Map<string, string[]>();
  const collect = (owner: string, fields: FieldMap, prefix = "") => {
    for (const [name, field] of Object.entries(fields)) {
      const choices = choicesHere(field);
      if (choices) choiceFields.set(`${owner}.${prefix}${name}`, choices);
      const inner = fieldsOf(field) ?? (itemOf(field) ? fieldsOf(itemOf(field)!) : undefined);
      if (inner) collect(owner, inner, `${prefix}${name}.`);
    }
  };
  for (const [name, def] of config.types) collect(name, def.fields);
  for (const [name, def] of config.components) collect(name, def.props as FieldMap);
  for (const [key, values] of Object.entries(input.facts?.values ?? {})) {
    const choices = choiceFields.get(key);
    if (!choices) continue;
    for (const [value, count] of Object.entries(values)) if (value !== "" && !choices.includes(value)) found.push({ id: `value:${key}=${value}`, kind: "value", count, text: `${key} holds ${JSON.stringify(value)}, not one of its choices, ${count} time${count === 1 ? "" : "s"}` });
  }

  // Keys the content carries that the schema doesn't declare: dropped by the load unless the config keeps them.
  const declared = (owner: string, key: string, fields: FieldMap | undefined, renamed: Readonly<Record<string, string>>) => Boolean(fields && (renamed[key] ?? key) in fields);
  for (const [model, keys] of Object.entries(input.analysis.undeclared)) {
    const type = typeOf(model);
    if (!type || !config.types.get(type)) continue;
    for (const [key, count] of Object.entries(keys)) {
      if (declared(type, key, config.types.get(type)!.fields, mapping.renamed[model] ?? {})) continue;
      found.push({ id: `undeclared:${type}.${key}`, kind: "undeclared", count, text: `${type}.${key}: ${count} entr${count === 1 ? "y fills" : "ies fill"} it, dropped; ${input.reads?.(key) ? "the site's code names it" : "nothing in the site reads it"}` });
    }
  }
  for (const [component, options] of Object.entries(input.analysis.undeclaredOptions)) {
    const name = mapping.components[component] ?? component;
    const def = config.components.get(name);
    if (!def) continue;
    for (const [key, count] of Object.entries(options)) {
      if (declared(name, key, def.props as FieldMap, mapping.renamed[component] ?? {})) continue;
      found.push({ id: `undeclared:${name}.${key}`, kind: "undeclared", count, text: `${name}.${key}: ${count} block${count === 1 ? " fills" : "s fill"} it, dropped; ${input.reads?.(key) ? "the site's code names it" : "nothing in the site reads it"}` });
    }
  }

  // What Insert offers, against what Builder offers, by page type (OFFER-2). Builder's names match ignoring case and spaces.
  const names = new Map([...config.components.keys()].map((name) => [squash(name), name]));
  const here = (builderName: string) => config.components.get(mapping.components[builderName] ?? builderName)?.name ?? names.get(squash(builderName));
  for (const model of input.models) {
    const type = typeOf(model.name);
    if (!type || (type !== "fragment" && !config.pages.has(type))) continue;
    const allow = (config.types.get(type)?.fields.blocks as { allow?: readonly string[] } | undefined)?.allow;
    const builder = new Set(
      [...input.registry.filter((component) => !component.hideFromInsertMenu && (!component.models || component.models.includes(model.name))).map((component) => component.name), ...(input.builtIns ?? [])]
        .map((name) => here(name) ?? name)
        // Builder's Symbol is a fragment, which Insert offers in its own section.
        .filter((name) => name !== "Symbol" && name !== "Fragment"),
    );
    const ours = new Set([...config.components.keys()].filter((name) => name !== "Fragment" && (!allow || allow.includes(name)) && offered(config, name, type)));
    for (const name of [...ours].filter((each) => !builder.has(each)).sort()) found.push({ id: `offer:${type}:+${name}`, kind: "offer", text: `${name} is offered on ${type} here, and not in Builder` });
    for (const name of [...builder].filter((each) => !ours.has(each)).sort()) found.push({ id: `offer:${type}:-${name}`, kind: "offer", text: `${name} is offered on ${type} in Builder, and not here` });
  }

  for (const [type, count] of Object.entries(input.refused ?? {}))
    if (count > 0) found.push({ id: `refused:${type}`, kind: "refused", count, text: `${count} ${type} entr${count === 1 ? "y" : "ies"} a save refused, not loaded (the load report's entry.refused.${type})` });

  // Components no block in the content uses.
  if (input.facts) {
    const regions = new Set([...config.regions.values()].map((region) => region.component));
    for (const name of [...config.components.keys()].sort())
      if (name !== "Fragment" && !regions.has(name) && !input.facts.blocks[name]) found.push({ id: `unused:${name}`, kind: "unused", text: `${name}: no block in the content uses it` });
  }

  const accepts = Object.entries(input.accept ?? {}).map(([pattern, reason]) => ({ pattern, reason, test: matcher(pattern), used: false }));
  const differences = found.map((difference): AuditDifference => {
    const accept = accepts.find((each) => each.test.test(difference.id));
    if (!accept) return difference;
    accept.used = true;
    return { ...difference, accepted: accept.reason };
  });
  const accepted = differences.filter((difference) => difference.accepted !== undefined).length;
  return { differences, accepted, notAccepted: differences.length - accepted, unusedAccepts: accepts.filter((each) => !each.used).map((each) => each.pattern) };
}

/** The audit as a report to read: what isn't accepted first, by kind, then what is, with its reason. */
export function auditText(report: AuditReport): string {
  const open = report.differences.filter((difference) => difference.accepted === undefined);
  const done = report.differences.filter((difference) => difference.accepted !== undefined);
  const lines = [`# The import, checked against Builder`, "", `${report.differences.length} differences: ${report.notAccepted} not accepted, ${report.accepted} accepted in import.config.ts.`, ""];
  if (open.length > 0) lines.push("## Not accepted", "", ...open.map((difference) => `- \`${difference.id}\` ${difference.text}`), "");
  if (done.length > 0) lines.push("## Accepted", "", ...done.map((difference) => `- \`${difference.id}\` ${difference.text}. Accepted: ${difference.accepted}`), "");
  if (report.unusedAccepts.length > 0) lines.push("## Accepts that match nothing", "", ...report.unusedAccepts.map((pattern) => `- \`${pattern}\``), "");
  return lines.join("\n");
}
