import { For, Show } from "solid-js";
import Pager from "./Pager";
import type { StoryPage } from "./story";
import Teaser from "./Teaser";

/** A search of every story's words, headline and text. The form needs no script: it asks for the page again with the words in its address. */
export default function Search(props: { stories: StoryPage; class?: string; id?: string }) {
  const words = () => props.stories.params?.q ?? "";
  return (
    <section id={props.id} class={["ledger-search", props.class]}>
      <form class="ledger-search-form" method="get" role="search">
        <label for="ledger-q">Search the Ledger</label>
        <input id="ledger-q" type="search" name="q" value={words()} />
        <button type="submit">Search</button>
      </form>
      <p class="ledger-muted" role="status">
        {words() ? `${props.stories.total} ${props.stories.total === 1 ? "story" : "stories"} about “${words()}”` : `The newest of ${props.stories.total} stories`}
      </p>
      <Show when={props.stories.items.length > 0}>
        <ol class="ledger-stories">
          <For each={props.stories.items}>{(story) => <li><Teaser story={story} /></li>}</For>
        </ol>
      </Show>
      <Pager page={props.stories.page} pages={props.stories.pages} params={props.stories.params} label="More results" />
    </section>
  );
}
