import { Image } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { formatDay, type Teaser } from "./story";

/** The front page's main story, picked by an editor: a large photo and headline. */
export default function LeadStory(props: { story: Teaser & { heroCaption?: string }; layout: string; class?: string; id?: string }) {
  return (
    <article id={props.id} class={["ledger-lead", props.class]} data-layout={props.layout}>
      <Show when={props.story.hero}>
        {(hero) => (
          <a class="ledger-lead-photo" href={props.story.path} tabindex="-1" aria-hidden="true">
            <Image asset={hero()} ratio="16:9" sizes="(min-width: 1100px) 48rem, 100vw" loading="eager" />
          </a>
        )}
      </Show>
      <div class="ledger-lead-text">
        <Show when={props.story.section}>{(section) => <a class="ledger-kicker" href={section().path}>{section().title}</a>}</Show>
        <h2 class="ledger-lead-title">
          <a href={props.story.path}>{props.story.title}</a>
        </h2>
        <Show when={props.story.dek}>{(dek) => <p class="ledger-lead-dek">{dek()}</p>}</Show>
        <p class="ledger-byline">
          <Show when={(props.story.authors?.length ?? 0) > 0}>
            By <For each={props.story.authors}>{(author, index) => <>{index() > 0 ? " and " : ""}{author.title}</>}</For>
            {" · "}
          </Show>
          <time datetime={props.story.publishedAt}>{formatDay(props.story.publishedAt)}</time>
        </p>
      </div>
    </article>
  );
}
