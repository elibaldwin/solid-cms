import { createEffect, createSignal, For, Show } from "solid-js";
import { Icon } from "../../../icons/Icon";

interface Heading {
  id: string;
  label: string;
}

/**
 * "Jump to": a list of the article's headings that opens in place, each a link to its heading. The list is read from
 * the page once it has loaded. The live site lists only the headings marked for it, a mark the import didn't keep, so
 * every h2 in the article's text is listed, and every h3 when the block asks.
 */
export default function JumpToButton(props: { includeH2?: boolean; includeH3?: boolean; id?: string; class?: string }) {
  const [headings, setHeadings] = createSignal<Heading[]>([]);
  let root: HTMLDetailsElement | undefined;
  const levels = () => [props.includeH2 !== false ? "h2" : "", props.includeH3 ? "h3" : ""].filter(Boolean).join(", ");
  createEffect(levels, (selector) => {
    const body = root?.closest(".uf-article-body") ?? document.querySelector("main");
    if (!selector || !body) return;
    const found = [...body.querySelectorAll<HTMLElement>(`.cms-rich-text :is(${selector})`)].filter((heading) => heading.textContent?.trim());
    setHeadings(
      found.map((heading, index) => {
        if (!heading.id) heading.id = `section-${index + 1}`;
        return { id: heading.id, label: heading.textContent!.trim() };
      }),
    );
  });
  return (
    // As live: the block spans its column, and holds the menu, at least 273 px wide.
    <div id={props.id} class={["uf-jump-to-block", props.class]}>
    <details ref={root} class="uf-jump-to">
      <summary class="uf-btn" data-look="outline">
        Jump to
        <Icon name="arrow-down-16" class="uf-jump-to-caret" />
      </summary>
      <Show when={headings().length > 0}>
        <ul>
          <For each={headings()}>
            {(heading) => (
              <li>
                <a
                  class="body-sm"
                  href={`#${heading.id}`}
                  onClick={() => {
                    if (root) root.open = false;
                  }}
                >
                  {heading.label}
                </a>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </details>
    </div>
  );
}
