import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";

interface Place {
  title: string;
  path: string;
  tagline?: string;
  town: string;
  street: string;
  phone?: string;
  photo?: ImageAsset;
}

/** The three restaurants, side by side. */
export default function LocationCards(props: { heading?: string; locations: { items: Place[] }; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["salt-locations", props.class]} aria-label={props.heading || "Our restaurants"}>
      <Show when={props.heading}>
        <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      <ul class="salt-cards">
        <For each={props.locations.items}>
          {(place) => (
            <li class="salt-card">
              <Show when={place.photo}>{(photo) => <Image class="salt-card-photo" asset={photo()} ratio="4:3" sizes="(min-width: 1080px) 24rem, (min-width: 720px) 45vw, 100vw" />}</Show>
              <h3>
                <a href={place.path}>{place.title}</a>
              </h3>
              <Show when={place.tagline}>{(tagline) => <p>{tagline()}</p>}</Show>
              <p class="salt-muted">
                {place.street}, {place.town}
                <Show when={place.phone}>
                  {(phone) => (
                    <>
                      <br />
                      <a href={`tel:${phone().replace(/[^\d+]/g, "")}`}>{phone()}</a>
                    </>
                  )}
                </Show>
              </p>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
