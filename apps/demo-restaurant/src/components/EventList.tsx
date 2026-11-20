import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { clockTime } from "../hours";

interface EventTeaser {
  title: string;
  path: string;
  date: string;
  time: string;
  summary?: string;
  price?: number;
  photo?: ImageAsset;
  location: { title: string };
}

const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });

/** Dinners, classes and nights out, soonest first. */
export default function EventList(props: { heading: string; events: { items: EventTeaser[] }; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["salt-events", props.class]} aria-label={props.heading}>
      <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      <ul class="salt-event-list">
        <For each={props.events.items}>
          {(event) => {
            const date = () => new Date(`${event.date}T12:00:00Z`);
            return (
              <li class="salt-event">
                <time class="salt-event-date" datetime={event.date}>
                  <span>{month.format(date())}</span>
                  <strong>{date().getUTCDate()}</strong>
                </time>
                <div>
                  <h3>
                    <a href={event.path}>{event.title}</a>
                  </h3>
                  <p class="salt-muted">
                    {weekday.format(date())} at {clockTime(event.time)}, {event.location.title}
                    <Show when={event.price}>{(price) => <> · ${price()}</>}</Show>
                  </p>
                  <Show when={event.summary}>{(summary) => <p>{summary()}</p>}</Show>
                </div>
                <Show when={event.photo}>{(photo) => <Image class="salt-event-photo" asset={photo()} ratio="4:3" sizes="10rem" />}</Show>
              </li>
            );
          }}
        </For>
      </ul>
    </section>
  );
}
