import { editable, isEditing, useSelected } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { Show, createSignal } from "solid-js";
import { Icon } from "../../icons/Icon";
import { ArrowButton, useTrack } from "../../blocks/layout/track";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

type Track = ReturnType<typeof useTrack>;

/** The title, and from md the buttons that step the row; in a fold's summary, pressing one doesn't fold it. */
function Bar(props: { title?: string; caret: boolean; track: Track }) {
  return (
    <div class="uf-archive-bar">
      <h2 class="uf-archive-title display-3">
        <Show when={props.caret}>
          <Icon name="arrow-up-22" class="uf-archive-caret" />
        </Show>
        <span data-cms-edit={editable("title")}>{props.title}</span>
      </h2>
      <div class="uf-archive-steps" onClick={(event) => event.preventDefault()}>
        <ArrowButton direction="left" label="Previous newsletter archive" size="small" disabled={!props.track.canPrev()} onClick={() => props.track.turn(-1)} />
        <ArrowButton direction="right" label="Next newsletter archive" size="small" disabled={!props.track.canNext()} onClick={() => props.track.turn(1)} />
      </div>
    </div>
  );
}

/**
 * A newsletter's past issues by month, or past reports by year: a card for each, side by side in a row that scrolls.
 * The cards are static HTML it is given as its children (ArchiveCards), and its data holds none (ISLAND-5). With its
 * arrow, the title folds the cards away and opens them again, with no script. From md, two buttons at the end of the
 * title row step the row by the cards in view (SIGNUP-2); on a phone it scrolls and snaps by touch. In the editor's
 * preview a fold starts as it does on the page, and opens while the archive or a text in it is selected (SAME-4).
 */
export default function Archive(props: { title?: string; showArrow?: boolean; showLine?: boolean; defaultState?: string; id?: string; class?: string; children?: JSX.Element }) {
  let root: HTMLElement | undefined;
  const track = useTrack({ find: () => root?.querySelector<HTMLElement>(".uf-archive-row") ?? undefined });
  const selected = useSelected();
  // In the editor the fold is opened here, since pressing the title also selects the archive, which opens it; pressing
  // the title's text edits it rather than folding the cards.
  const [opened, setOpened] = createSignal(false);
  const onTitle = (event: MouseEvent) => {
    if (!isEditing()) return;
    event.preventDefault();
    if (!(event.target as Element).closest("[data-cms-edit]")) setOpened((open) => !open);
  };
  return (
    <section ref={root} id={props.id} class={["uf-archive", props.class]} data-line={props.showLine ? "" : undefined}>
      <Show
        when={props.showArrow}
        fallback={
          <>
            <LayoutGrid class="uf-archive-head">
              <Bar title={props.title} caret={false} track={track} />
            </LayoutGrid>
            {props.children}
          </>
        }
      >
        <details class="uf-archive-fold" open={props.defaultState === "expanded" || selected() || opened() || undefined}>
          <LayoutGrid as="summary" class="uf-archive-head" onClick={onTitle}>
            <Bar title={props.title} caret track={track} />
          </LayoutGrid>
          {props.children}
        </details>
      </Show>
    </section>
  );
}
