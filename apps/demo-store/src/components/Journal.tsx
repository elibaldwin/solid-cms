import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";

const day = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/** The newest stories from the workshop and the hills. */
export default function Journal(props: { heading: string; stories: { items: { title: string; dek?: string; path: string; date: string; hero?: ImageAsset }[] }; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["fern-journal", props.class]}>
      <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      <ul class="fern-stories">
        <For each={props.stories.items}>
          {(story) => (
            <li>
              <article>
                <Show when={story.hero}>{(hero) => <Image asset={hero()} ratio="3:2" sizes="(min-width: 1080px) 24rem, 100vw" />}</Show>
                <time datetime={story.date}>{day.format(new Date(story.date))}</time>
                <h3>
                  <a href={story.path}>{story.title}</a>
                </h3>
                <Show when={story.dek}>{(dek) => <p class="fern-muted">{dek()}</p>}</Show>
              </article>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
