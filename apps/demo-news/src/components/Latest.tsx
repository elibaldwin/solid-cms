import { editable } from "@cms/solid/edit";
import { For } from "solid-js";
import { formatTime, formatDay, type StoryPage } from "./story";

/** The newest stories from every section, as they were published. */
export default function Latest(props: { heading: string; stories: StoryPage; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["ledger-latest", props.class]}>
      <h2 class="ledger-list-heading" data-cms-edit={editable("heading")}>{props.heading}</h2>
      <ol class="ledger-timeline">
        <For each={props.stories.items}>
          {(story) => (
            <li>
              <time datetime={story.publishedAt}>
                <span>{formatDay(story.publishedAt)}</span> <span>{formatTime(story.publishedAt)}</span>
              </time>
              <a href={story.path}>{story.title}</a>
            </li>
          )}
        </For>
      </ol>
    </section>
  );
}
