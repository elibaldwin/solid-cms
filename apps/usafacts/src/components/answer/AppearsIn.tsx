import { For, Show } from "solid-js";

interface Guide {
  title?: string;
  path?: string;
  answerBlocks?: number;
}

/** The guides that include this page (SHELL-2), from the page type's query. */
export default function AppearsIn(props: { guides?: unknown }) {
  const guides = () => ((props.guides as { items?: Guide[] } | undefined)?.items ?? []).filter((guide) => guide.title && guide.path);
  return (
    <Show when={guides().length > 0}>
      <nav class="uf-appears-in" aria-labelledby="uf-appears-in">
        <h2 id="uf-appears-in">Appears in</h2>
        <ul>
          <For each={guides()}>
            {(guide) => (
              <li>
                <a href={guide.path}>
                  <span class="uf-appears-in-title">{guide.title}</span>
                  <Show when={guide.answerBlocks}>
                    <span class="uf-note">{guide.answerBlocks} answers</span>
                  </Show>
                </a>
              </li>
            )}
          </For>
        </ul>
      </nav>
    </Show>
  );
}
