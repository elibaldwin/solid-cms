import { isServer } from "@solidjs/web";
import { createEffect, createSignal } from "solid-js";
import { iconNameOf, iconSize, parseIcon, type IconFile } from "./set";

// Each file is its own small module, so a page's script loads only the icons it draws after it has loaded.
const loaders = new Map(Object.entries(import.meta.glob<string>("./svg/*.svg", { query: "?raw", import: "default" })).map(([path, load]) => [iconNameOf(path), load]));
const files = new Map<string, IconFile>();
const pending = new Map<string, Promise<IconFile | undefined>>();

// The server draws every icon in the page it sends, so it reads the whole set once, when it starts.
if (isServer) await Promise.all([...loaders].map(async ([name, load]) => files.set(name, parseIcon(await load())!)));

/** Whether the set has an icon by this name. */
export const hasIcon = (name: string) => loaders.has(name);

function load(name: string): Promise<IconFile | undefined> {
  let loading = pending.get(name);
  if (!loading) {
    loading = loaders.get(name)!().then((text) => {
      const file = parseIcon(text);
      if (file) files.set(name, file);
      return file;
    });
    pending.set(name, loading);
  }
  return loading;
}

/** What a drawn icon shows, read back from the page: the island that hydrates it then needs no copy of the file. */
const fromElement = (element: SVGSVGElement): IconFile => ({
  viewBox: element.getAttribute("viewBox") ?? undefined,
  fill: element.getAttribute("fill") ?? undefined,
  preserveAspectRatio: element.getAttribute("preserveAspectRatio") ?? undefined,
  width: Number(element.getAttribute("width")) || undefined,
  height: Number(element.getAttribute("height")) || undefined,
  inner: element.innerHTML,
});

/**
 * One icon of the set, by name (ICON-2): the file as it is, in the current text color, at the size its name carries.
 * A name the set lacks draws nothing and is marked with `data-icon-missing`, which the page sweep lists (ICON-4).
 * Decorative unless it has a label.
 */
export function Icon(props: { name: string; class?: string | (string | undefined)[]; label?: string }) {
  const [loaded, setLoaded] = createSignal<{ name: string; file: IconFile }>();
  let element: SVGSVGElement | undefined;
  let first = true;
  const file = () => {
    const known = files.get(props.name);
    if (known) return known;
    const late = loaded();
    return late?.name === props.name ? late.file : undefined;
  };
  const size = () => {
    const each = file();
    return each ? iconSize(props.name, each) : {};
  };
  createEffect(
    () => props.name,
    (name) => {
      const hydrated = first && element?.firstChild;
      first = false;
      if (files.has(name) || !loaders.has(name)) return;
      if (hydrated) files.set(name, fromElement(element!));
      else void load(name).then((each) => each && setLoaded({ name, file: each }));
    },
  );
  return (
    <svg
      ref={element}
      class={["uf-icon", props.class]}
      data-icon={props.name}
      data-icon-missing={hasIcon(props.name) ? undefined : props.name}
      viewBox={file()?.viewBox}
      width={size().width}
      height={size().height}
      fill={file()?.fill}
      preserveAspectRatio={file()?.preserveAspectRatio as "none" | undefined}
      role={props.label ? "img" : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : "true"}
      // The set's own files, committed with the app: trusted markup, drawn as it is.
      // oxlint-disable-next-line solid/no-innerhtml
      innerHTML={file()?.inner ?? ""}
    />
  );
}
