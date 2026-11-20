import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";
import type { StoryPage } from "./story";
import Teaser from "./Teaser";

/** Later stories that name this one as related: the follow-ups. Nothing is shown until there is one. */
export default function LinkedFrom(props: { heading: string; stories: StoryPage; class?: string; id?: string }) {
  return (
    <Show when={props.stories.items.length > 0}>
      <aside id={props.id} class={["ledger-linked", props.class]} aria-labelledby="ledger-linked-heading">
        <h2 class="ledger-list-heading" id="ledger-linked-heading" data-cms-edit={editable("heading")}>{props.heading}</h2>
        <ol class="ledger-stories">
          <For each={props.stories.items}>{(story) => <li><Teaser story={story} /></li>}</For>
        </ol>
      </aside>
    </Show>
  );
}
