import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";

interface Mention {
  title: string;
  outlet: string;
  quote: string;
  date: string;
  url?: string;
  location?: { title: string; path: string } | null;
}

const monthYear = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** What has been written about the restaurants, newest first. */
export default function PressList(props: { heading?: string; mentions: { items: Mention[] }; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["salt-press", props.class]} aria-label={props.heading || "Press"}>
      <Show when={props.heading}>
        <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      <ul class="salt-press-list">
        <For each={props.mentions.items}>
          {(mention) => (
            <li>
              <figure>
                <blockquote>{mention.quote}</blockquote>
                <figcaption>
                  <strong>{mention.outlet}</strong>,{" "}
                  <Show when={mention.url} fallback={<cite>{mention.title}</cite>}>
                    {(url) => (
                      <a href={url()}>
                        <cite>{mention.title}</cite>
                      </a>
                    )}
                  </Show>
                  , <time datetime={mention.date}>{monthYear.format(new Date(`${mention.date}T12:00:00Z`))}</time>
                  <Show when={mention.location}>
                    {(place) => (
                      <>
                        {" "}
                        on <a href={place().path}>{place().title}</a>
                      </>
                    )}
                  </Show>
                </figcaption>
              </figure>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
