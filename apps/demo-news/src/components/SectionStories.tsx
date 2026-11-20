import { For, Show } from "solid-js";
import type { StoryPage } from "./story";
import Teaser from "./Teaser";

/** The newest stories of one section, under the section's name. */
export default function SectionStories(props: { section: { title: string; path: string }; stories: StoryPage; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["ledger-section-stories", props.class]}>
      <h2 class="ledger-list-heading">
        <a href={props.section.path}>{props.section.title}</a>
      </h2>
      <Show when={props.stories.items.length > 0} fallback={<p class="ledger-muted">Nothing here yet.</p>}>
        <ol class="ledger-stories">
          <For each={props.stories.items}>{(story, index) => <li><Teaser story={story} photo={index() === 0} /></li>}</For>
        </ol>
      </Show>
    </section>
  );
}
