import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";
import type { Teaser as Story } from "./story";
import Teaser from "./Teaser";

/** Stories an editor picked, in the order they picked them. */
export default function StoryList(props: { heading?: string; stories?: Story[]; look: string; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["ledger-list", props.class]} data-look={props.look}>
      <Show when={props.heading}>
        <h2 class="ledger-list-heading" data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      <ol class="ledger-stories">
        <For each={props.stories ?? []}>{(story) => <li><Teaser story={story} photo={props.look === "cards"} compact={props.look === "numbered"} /></li>}</For>
      </ol>
    </section>
  );
}
