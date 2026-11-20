import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";
import Pager from "./Pager";
import type { StoryPage } from "./story";
import Teaser from "./Teaser";

/** Every story of a section, an author or a tag, newest first, twelve to a page. */
export default function Archive(props: { heading?: string; stories: StoryPage; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["ledger-archive", props.class]}>
      <Show when={props.heading}>
        <h2 class="ledger-list-heading" data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      <Show when={props.stories.items.length > 0} fallback={<p class="ledger-muted">No stories yet.</p>}>
        <ol class="ledger-stories" data-look="cards">
          <For each={props.stories.items}>{(story) => <li><Teaser story={story} photo /></li>}</For>
        </ol>
      </Show>
      <Pager page={props.stories.page} pages={props.stories.pages} params={props.stories.params} label="More stories" />
    </section>
  );
}
