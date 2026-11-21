/** Generated source as a tree, so the printer decides where lines break and how everything is written. */
export type Code =
  | { readonly raw: string }
  | { readonly call: string; readonly args: readonly Code[] }
  | { readonly entries: readonly (readonly [string, Code])[]; readonly broken?: boolean }
  | { readonly items: readonly Code[]; readonly broken?: boolean };

/** The widest a line gets, where it can be broken. */
export const WIDTH = 120;

export const raw = (text: string): Code => ({ raw: text });

/** A call, without the arguments that are left out. */
export const call = (name: string, ...args: (Code | undefined)[]): Code => ({ call: name, args: args.filter((arg) => arg !== undefined) });

/** An object, without the entries that are left out. `broken` puts one entry to a line even where they would fit on one. */
export const object = (entries: readonly (readonly [string, Code | undefined])[], broken = false): Code => ({
  entries: entries.filter((entry): entry is readonly [string, Code] => entry[1] !== undefined),
  broken,
});

export const array = (items: readonly Code[], broken = false): Code => ({ items, broken });

/** An options object, or nothing when there are none. */
export const options = (entries: readonly (readonly [string, Code | undefined])[]): Code | undefined => {
  const node = object(entries);
  return "entries" in node && node.entries.length > 0 ? node : undefined;
};

/** A plain value as code: strings, numbers, booleans, null, and arrays and objects of them. */
export function lit(value: unknown): Code {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") return raw(JSON.stringify(value));
  if (Array.isArray(value)) return array(value.map(lit));
  if (typeof value === "object") return object(Object.entries(value).filter(([, each]) => each !== undefined).map(([name, each]) => [name, lit(each)] as const));
  throw new Error(`Not a plain value: ${String(value)}`);
}

/** An object key: bare where it is an identifier, quoted otherwise. */
export const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));

/** The code on one line. */
function inline(code: Code): string {
  if ("raw" in code) return code.raw;
  if ("call" in code) return `${code.call}(${code.args.map(inline).join(", ")})`;
  if ("entries" in code) return code.entries.length === 0 ? "{}" : `{ ${code.entries.map(([name, value]) => `${key(name)}: ${inline(value)}`).join(", ")} }`;
  return `[${code.items.map(inline).join(", ")}]`;
}

const isBroken = (code: Code) => ("entries" in code && code.broken === true && code.entries.length > 0) || ("items" in code && code.broken === true && code.items.length > 0);
/** Whether the code has to take more than one line, wherever it is. */
const mustBreak = (code: Code): boolean =>
  isBroken(code) ||
  ("call" in code && code.args.some(mustBreak)) ||
  ("entries" in code && code.entries.some(([, value]) => mustBreak(value))) ||
  ("items" in code && code.items.some(mustBreak));

/** Lines of the parts given, one to a line, indented a step from `indent`, each with a trailing comma. */
function lines(parts: readonly [string, Code][], indent: number): string {
  const inner = " ".repeat(indent + 2);
  return parts.map(([head, value]) => `${inner}${head}${layout(value, indent + 2, indent + 2 + head.length, 1)},\n`).join("");
}

/** An object or array with its entries one to a line. */
function opened(code: Code, indent: number): string {
  if ("entries" in code) return code.entries.length === 0 ? "{}" : `{\n${lines(code.entries.map(([name, value]) => [`${key(name)}: `, value]), indent)}${" ".repeat(indent)}}`;
  if ("items" in code) return code.items.length === 0 ? "[]" : `[\n${lines(code.items.map((item) => ["", item]), indent)}${" ".repeat(indent)}]`;
  throw new Error("Only an object or an array opens");
}

const opens = (code: Code | undefined) => code !== undefined && (("entries" in code && code.entries.length > 0) || ("items" in code && code.items.length > 0));

/**
 * The code, starting at `column` on a line indented by `indent`, with `tail` more characters after it on its last line.
 * On one line where it fits in the width; otherwise one entry to a line. A call whose last argument is an object or
 * array keeps the others on its first line where they fit, and opens that one.
 */
function layout(code: Code, indent: number, column: number, tail: number): string {
  if (!mustBreak(code)) {
    const flat = inline(code);
    if (column + flat.length + tail <= WIDTH) return flat;
  }
  if ("raw" in code) return code.raw;
  if (!("call" in code)) return opened(code, indent);
  if (code.args.length === 0) return `${code.call}()`;
  const last = code.args.at(-1);
  const heads = code.args.slice(0, -1);
  if (opens(last) && !heads.some(mustBreak)) {
    const head = `${code.call}(${heads.map((arg) => `${inline(arg)}, `).join("")}`;
    if (column + head.length + 1 <= WIDTH) return `${head}${opened(last!, indent)})`;
  }
  return `${code.call}(\n${lines(code.args.map((arg) => ["", arg]), indent)}${" ".repeat(indent)})`;
}

/** The code as source, starting at `column` on a line indented by `indent`, with `tail` characters after it. */
export const print = (code: Code, indent = 0, column = indent, tail = 0) => layout(code, indent, column, tail);

/** An exported or local constant: its declaration, then the value, as far as it fits on the same line. */
export const constant = (declaration: string, value: Code) => `${declaration} = ${print(value, 0, declaration.length + 3, 1)};`;
