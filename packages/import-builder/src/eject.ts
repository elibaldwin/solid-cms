import { existsSync } from "node:fs";
import { mkdir, readdir, rm } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { ASSET_TYPE, fieldsOf, isFileField, isImageField, isQuery, isRef, itemOf, type AnyField } from "@cms/core";
import { array, call, constant, lit, object, options, type Code } from "./print";

export const GENERATED_CONFIG = "src/generated/config.ts";
export const GENERATED_MAPPING = "src/generated/mapping.json";
/** Where an ejected app's schema is, and the mapping the loader reads beside it (OWN-6). */
export const SCHEMA_DIR = "src/schema";
export const EJECTED_MAPPING = `${SCHEMA_DIR}/mapping.json`;

/** A field as the call to `f` that makes it: how eject writes out a field `import.config.ts` gives. */
export function fieldCode(field: AnyField): Code {
  const given = (extra: Readonly<Record<string, unknown>> = {}) =>
    options(Object.entries({ ...field.options, ...extra }).map(([name, value]) => [name, value === undefined ? undefined : lit(value)] as const));
  const shape = field as AnyField & { choices?: readonly string[]; group?: string; source?: string; embeds?: readonly string[]; pageQuery?: string };
  if (isRef(field)) {
    const many = field.kind === "refs";
    if ("accept" in field && field.target === ASSET_TYPE) return call("f.asset", given());
    if (field.targets.length > 1) return call(many ? "f.refsAny" : "f.refAny", lit(field.targets), given({ select: field.selects }));
    return call(many ? "f.refs" : "f.ref", lit(field.target), given({ select: field.select }));
  }
  if (isQuery(field)) {
    const { target, select, where, orderBy, limit, pageParam, sort, search } = field.query;
    return call(
      "f.query",
      lit(target),
      object([
        ["select", lit(select)],
        ["where", Object.keys(where).length > 0 ? lit(where) : undefined],
        ["orderBy", Object.keys(orderBy).length > 0 ? lit(orderBy) : undefined],
        ["limit", lit(limit)],
        ["page", pageParam ? lit({ url: pageParam }) : undefined],
        ["sort", sort ? lit({ url: sort.param, options: sort.options, default: sort.default }) : undefined],
        ["search", search ? lit(search) : undefined],
      ]),
    );
  }
  const item = itemOf(field);
  if (item) return call("f.array", fieldCode(item), given());
  if (isImageField(field)) return call("f.image", given());
  if (isFileField(field)) return call("f.file", given());
  const nested = fieldsOf(field);
  if (nested) return call("f.object", object(Object.entries(nested).map(([name, inner]) => [name, fieldCode(inner)])), given());
  switch (field.kind) {
    case "text":
      return field.options.multiline ? call("f.multiline", given({ multiline: undefined })) : call("f.text", given());
    case "richText":
      // The components it embeds by name, as the field keeps them.
      return call("f.richText", given("embeds" in field.options ? { embeds: shape.embeds } : {}));
    case "number":
    case "boolean":
    case "date":
    case "datetime":
    case "json":
    case "link":
    case "blocks":
      return call(`f.${field.kind}`, given());
    case "select":
    case "multiSelect":
      return call(`f.${field.kind}`, lit(shape.choices), given());
    case "color":
    case "token":
      return call(`f.${field.kind}`, lit(shape.group), given());
    case "external":
      return call("f.external", lit(shape.source), given());
    case "pageQuery":
      return call("f.pageQuery", lit(shape.pageQuery));
  }
  throw new Error(`A field of kind "${field.kind}" can't be written as source.`);
}

/** The schema's parts, as the generator makes them. */
export interface SchemaParts {
  exportedAt: string | undefined;
  starter: Code;
  builtIns: readonly Code[];
  components: readonly Code[];
  types: readonly Code[];
  pages: readonly Code[];
  /** The editor's icons the components name (INSERT-2). */
  icons: readonly string[];
  tokens: Code;
  highlightThemes: Code;
  remoteHosts: Code;
  colorAliases: Code;
}

/** The import of the names a file's code calls, or nothing when it calls none. */
function imports(from: string, names: readonly string[], body: string): string {
  const used = names.filter((name) => new RegExp(`(?<![\\w$.])${name}[.(]`).test(body));
  return used.length > 0 ? `import { ${used.join(", ")} } from "${from}";\n` : "";
}

/** OWN-6: the schema as source kept by hand, split by part, with an index that is what the app's config imports. */
export function ejectedFiles(parts: SchemaParts): Record<string, string> {
  const components = [
    constant("const starter", parts.starter),
    "",
    "/** Builder's built-ins that are blocks here, and the raw HTML block for its custom code and embeds. */",
    constant("export const builtInBlocks", array(parts.builtIns)),
    "",
    "/** The site's own components, from Builder: placeholders that show their props, until each has a view of its own. */",
    constant("export const imported", array(parts.components, true)),
    "",
    "export const components = [...builtInBlocks, ...imported];",
    "/** The components a page's blocks may be. */",
    "export const componentNames = components.map((each) => each.name);",
    "",
  ].join("\n");
  const types = `${constant("export const types", array(parts.types, true))}\n`;
  const pages = `${constant("export const pages", array(parts.pages, true))}\n`;
  const tokens = [
    "/** Breakpoints, the palette's ramps, text sizes and highlights. */",
    constant("export const tokens", parts.tokens),
    "",
    "/** Builder's highlight themes, each drawn with a highlight token. */",
    constant("export const highlightThemes", parts.highlightThemes),
    "",
    "/** The hosts the content's images by address are on: the only ones an editor may add more from. */",
    constant("export const remoteHosts", parts.remoteHosts),
    "",
    "/** A retired palette's colors, and the tokens that replaced them. */",
    constant("export const colorAliases: Record<string, string>", parts.colorAliases),
    "",
  ].join("\n");
  return {
    [`${SCHEMA_DIR}/index.ts`]: `// The site's schema, kept by hand. It began as the import of the Builder export of ${parts.exportedAt ?? "an undated export"}.
// A change to it needs a migration ("cms migrate:generate"). mapping.json, beside it, is how "cms import builder load"
// puts Builder's content into it.
export { builtInBlocks, componentNames, components, imported } from "./components";
export { pages } from "./pages";
export { colorAliases, highlightThemes, remoteHosts, tokens } from "./tokens";
export { types } from "./types";
`,
    [`${SCHEMA_DIR}/components.ts`]: `${imports("@cms/blocks", ["rawHtmlBlock", "starterBlocks"], components)}${imports("@cms/core", ["f"], components)}${imports("@cms/solid", ["component"], components)}${parts.icons.length > 0 ? `import { ${parts.icons.join(", ")} } from "@cms/ui/icons";\n` : ""}${imports("../placeholder", ["placeholder"], components)}\n${components}`,
    [`${SCHEMA_DIR}/types.ts`]: `${imports("@cms/core", ["f", "fragmentType", "type"], types)}\n${types}`,
    [`${SCHEMA_DIR}/pages.ts`]: `${imports("@cms/core", ["f", "page"], pages)}import { componentNames } from "./components";\n\n${pages}`,
    [`${SCHEMA_DIR}/tokens.ts`]: tokens,
  };
}

/** The app's own source and settings, which may import the generated files. */
async function sources(app: string): Promise<string[]> {
  const found: string[] = [];
  for await (const path of new Bun.Glob("**/*.{ts,tsx,js,jsx,mts,mjs,json}").scan({ cwd: app })) {
    if (/(^|\/)(node_modules|dist)\//.test(path) || path.startsWith(`${SCHEMA_DIR}/`) || [GENERATED_CONFIG, GENERATED_MAPPING, "import.config.ts"].includes(path)) continue;
    found.push(path);
  }
  return found.sort();
}

/** What eject did, by path in the app; and the files that still mention what it removed, for a person to change. */
export interface Ejected {
  written: string[];
  rewritten: string[];
  removed: string[];
  mentions: string[];
}

/**
 * OWN-6: writes the ejected schema and mapping into the app, points the app's imports of the generated config and
 * mapping at them, and removes the generated files and import.config.ts, whose choices are in the schema now.
 */
export async function ejectApp(app: string, files: Readonly<Record<string, string>>): Promise<Ejected> {
  const done: Ejected = { written: [], rewritten: [], removed: [], mentions: [] };
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(app, path)), { recursive: true });
    await Bun.write(join(app, path), text);
    done.written.push(path);
  }
  const moved = new Map([
    [join(app, GENERATED_CONFIG).replace(/\.ts$/, ""), join(app, SCHEMA_DIR)],
    [join(app, GENERATED_MAPPING), join(app, EJECTED_MAPPING)],
  ]);
  for (const path of await sources(app)) {
    const file = join(app, path);
    const text = await Bun.file(file).text();
    const next = text.replace(/(\bfrom\s*|\bimport\s*\(\s*)(["'])(\.{1,2}\/[^"']*)\2/g, (whole, head: string, quote: string, specifier: string) => {
      const target = moved.get(resolve(dirname(file), specifier).replace(/(\/index)?\.(ts|tsx|js)$/, ""));
      if (!target) return whole;
      const to = relative(dirname(file), target);
      return `${head}${quote}${to.startsWith(".") ? to : `./${to}`}${quote}`;
    });
    if (next !== text) {
      await Bun.write(file, next);
      done.rewritten.push(path);
    }
    if (/src\/generated|import\.config/.test(next)) done.mentions.push(path);
  }
  for (const path of [GENERATED_CONFIG, GENERATED_MAPPING, "import.config.ts"]) {
    if (!existsSync(join(app, path))) continue;
    await rm(join(app, path));
    done.removed.push(path);
  }
  const generated = join(app, dirname(GENERATED_CONFIG));
  if (existsSync(generated) && (await readdir(generated)).length === 0) await rm(generated, { recursive: true });
  return done;
}
