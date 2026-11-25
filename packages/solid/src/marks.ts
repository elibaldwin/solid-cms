// FID-1: the measurement mode. With it on, a published block's root element carries its stored id and its
// component's name, so a tool can find the block on the page. It is off for readers: a host turns it on for a
// measuring run only.

let marking = false;

export const setBlockMarks = (on: boolean) => {
  marking = on;
};

export const blockMarks = () => marking;

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Server output with the attributes put on its first element, wherever it is in the output's parts. */
export function markFirst<T>(output: T, attributes: Record<string, string>): T {
  const text = Object.entries(attributes)
    .map(([name, value]) => ` ${name}="${escape(value)}"`)
    .join("");
  let done = false;
  const visit = (value: unknown): unknown => {
    if (done || value === null || value === undefined) return value;
    if (Array.isArray(value)) return value.map(visit);
    if (typeof value === "function") return (...args: unknown[]) => visit((value as (...args: unknown[]) => unknown)(...args));
    if (typeof value === "object" && "t" in value) {
      const template = (value as { t: unknown }).t;
      if (typeof template === "string") {
        if (!/<[a-zA-Z]/.test(template)) return value;
        done = true;
        return { ...value, t: template.replace(/<([a-zA-Z][\w-]*)/, (tag) => tag + text) };
      }
      if (Array.isArray(template)) {
        const at = template.findIndex((part) => typeof part === "string" && /<[a-zA-Z]/.test(part));
        if (at < 0) return value;
        done = true;
        const parts = [...template];
        parts[at] = (parts[at] as string).replace(/<([a-zA-Z][\w-]*)/, (tag) => tag + text);
        return { ...value, t: parts };
      }
    }
    return value;
  };
  return visit(output) as T;
}
