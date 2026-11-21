import { Image } from "@cms/solid/image";
import { Show } from "solid-js";
import Logo from "./Logo";
import { formatDay, type Teaser as Story } from "./story";

/**
 * One story in a list: its section, headline, dek and date. In a list that shows photos every story has one: its own,
 * or the paper's mark on a panel of the same shape, so the headlines in a row start on one line (SITE-1). A compact
 * entry, as the numbered list has, is its headline and then one line with the section and the date (SITE-3).
 */
export default function Teaser(props: { story: Story; photo?: boolean; compact?: boolean; level?: "h2" | "h3" }) {
  return (
    <article class="ledger-teaser">
      <Show when={props.photo}>
        <Show
          when={props.story.hero}
          fallback={
            <div class="ledger-teaser-photo ledger-teaser-placeholder" aria-hidden="true">
              <Logo />
            </div>
          }
        >
          {(hero) => <Image class="ledger-teaser-photo" asset={hero()} ratio="3:2" sizes="(min-width: 768px) 20rem, 100vw" />}
        </Show>
      </Show>
      <Show when={!props.compact}>
        <Kicker story={props.story} />
      </Show>
      <Show when={props.level === "h2"} fallback={<h3 class="ledger-teaser-title"><a href={props.story.path}>{props.story.title}</a></h3>}>
        <h2 class="ledger-teaser-title"><a href={props.story.path}>{props.story.title}</a></h2>
      </Show>
      <Show
        when={props.compact}
        fallback={
          <>
            <Show when={props.story.dek}>{(dek) => <p class="ledger-dek">{dek()}</p>}</Show>
            <time class="ledger-date" datetime={props.story.publishedAt}>{formatDay(props.story.publishedAt)}</time>
          </>
        }
      >
        <p class="ledger-teaser-meta">
          <Kicker story={props.story} />
          <time class="ledger-date" datetime={props.story.publishedAt}>{formatDay(props.story.publishedAt)}</time>
        </p>
      </Show>
    </article>
  );
}

function Kicker(props: { story: Story }) {
  return <Show when={props.story.section}>{(section) => <a class="ledger-kicker" href={section().path}>{section().title}</a>}</Show>;
}
