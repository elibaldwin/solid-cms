import { Image } from "@cms/solid/image";
import { Show } from "solid-js";
import { formatDay, type Teaser as Story } from "./story";

/** One story in a list: its section, headline, dek and date, and its photo when the list shows photos. */
export default function Teaser(props: { story: Story; photo?: boolean; level?: "h2" | "h3" }) {
  return (
    <article class="ledger-teaser">
      <Show when={props.photo && props.story.hero}>{(hero) => <Image class="ledger-teaser-photo" asset={hero()} ratio="3:2" sizes="(min-width: 768px) 20rem, 100vw" />}</Show>
      <Show when={props.story.section}>{(section) => <a class="ledger-kicker" href={section().path}>{section().title}</a>}</Show>
      <Show when={props.level === "h2"} fallback={<h3 class="ledger-teaser-title"><a href={props.story.path}>{props.story.title}</a></h3>}>
        <h2 class="ledger-teaser-title"><a href={props.story.path}>{props.story.title}</a></h2>
      </Show>
      <Show when={props.story.dek}>{(dek) => <p class="ledger-dek">{dek()}</p>}</Show>
      <time class="ledger-date" datetime={props.story.publishedAt}>{formatDay(props.story.publishedAt)}</time>
    </article>
  );
}
