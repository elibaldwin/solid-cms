import { For, createSignal, onSettled } from "solid-js";

interface Section {
  id: string;
  label: string;
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "section";

/**
 * "Jump to" (HOME-1): a menu of the page's section headings, the H2s and, when asked, the H3s of its text and its
 * section intros, each a link to its heading. The list is made in the browser once the page is there; without script
 * the menu is empty. Its clicks aren't tracked (QUIET-2).
 */
export default function JumpToButton(props: { includeH2?: boolean; includeH3?: boolean; id?: string; class?: string }) {
  const [sections, setSections] = createSignal<Section[]>([]);
  let menu: HTMLDetailsElement | undefined;
  onSettled(() => {
    const levels = [props.includeH2 !== false ? "h2" : "", props.includeH3 ? "h3" : ""].filter(Boolean);
    if (levels.length === 0) return;
    const selector = levels.flatMap((level) => [`.cms-rich-text ${level}`, `${level}[data-jump-to]`]).join(", ");
    const root = menu?.closest("main") ?? document.body;
    const taken = new Set([...document.querySelectorAll("[id]")].map((element) => element.id));
    const found: Section[] = [];
    for (const heading of root.querySelectorAll<HTMLElement>(selector)) {
      const label = heading.textContent?.trim();
      if (!label) continue;
      if (!heading.id) {
        let id = slug(label);
        for (let n = 2; taken.has(id); n++) id = `${slug(label)}-${n}`;
        taken.add(id);
        heading.id = id;
      }
      found.push({ id: heading.id, label });
    }
    setSections(found);
  });
  return (
    <details
      id={props.id}
      class={["uf-jump", props.class]}
      data-empty={sections().length === 0 ? "" : undefined}
      ref={(element) => {
        menu = element;
      }}
    >
      <summary>
        Jump to
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </summary>
      <ul class="uf-jump-list">
        <For each={sections()}>
          {(section) => (
            <li>
              <a
                href={`#${section.id}`}
                onClick={() => {
                  if (menu) menu.open = false;
                }}
              >
                {section.label}
              </a>
            </li>
          )}
        </For>
      </ul>
    </details>
  );
}
