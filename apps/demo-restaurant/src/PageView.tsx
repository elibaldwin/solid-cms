import { Image, type ImageAsset } from "@cms/solid/image";
import { editable } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import { DAYS, DAY_NAMES, clockTime, type Hours, type HoursException } from "./hours";

const longDate = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const noon = (date: string) => new Date(`${date}T12:00:00Z`);
const SERVICE: Record<string, string> = { brunch: "Brunch", dinner: "Dinner", drinks: "Drinks", "all-day": "All day", seasonal: "Seasonal" };

/** Where a restaurant is: a drawing of the coast with a pin, and a link to a real map. No map service is loaded. */
function MapCard(props: { title: string; map?: { lat: number; lng: number } }) {
  return (
    <Show when={props.map}>
      {(map) => (
        <figure class="salt-map">
          <svg viewBox="0 0 320 180" role="img" aria-label={`A sketch of the coast with ${props.title} marked`}>
            <rect class="salt-map-sea" width="320" height="180" />
            <path class="salt-map-land" d="M0 0H320V70C290 82 270 64 246 80S206 118 176 104 140 70 112 92 70 128 40 120 10 136 0 132Z" />
            <path class="salt-map-road" d="M20 20C80 40 120 30 160 50S240 40 300 30" />
            <circle class="salt-map-pin" cx="160" cy="62" r="9" />
            <circle class="salt-map-pin-dot" cx="160" cy="62" r="3.5" />
          </svg>
          <figcaption>
            {Math.abs(map().lat).toFixed(3)}° N, {Math.abs(map().lng).toFixed(3)}° W ·{" "}
            <a href={`https://www.openstreetmap.org/?mlat=${map().lat}&mlon=${map().lng}#map=15/${map().lat}/${map().lng}`}>Open in a map</a>
          </figcaption>
        </figure>
      )}
    </Show>
  );
}

/** Opening hours, day by day, and the dates that differ. */
function HoursTable(props: { hours: Hours[]; exceptions: HoursException[] }) {
  return (
    <section class="salt-hours" aria-labelledby="salt-hours">
      <h2 id="salt-hours">Hours</h2>
      <dl>
        <For each={DAYS}>
          {(day) => {
            const sittings = () => props.hours.filter((each) => each.day === day);
            return (
              <>
                <dt>{DAY_NAMES[day]}</dt>
                <dd>
                  <Show when={sittings().length > 0} fallback={<span class="salt-muted">Closed</span>}>
                    <For each={sittings()}>
                      {(each, index) => (
                        <span>
                          {index() > 0 ? "; " : ""}
                          {each.service ? `${each.service} ` : ""}
                          {clockTime(each.opens)} to {clockTime(each.closes)}
                        </span>
                      )}
                    </For>
                  </Show>
                </dd>
              </>
            );
          }}
        </For>
      </dl>
      <Show when={props.exceptions.length > 0}>
        <h3>Holidays</h3>
        <ul class="salt-exceptions">
          <For each={props.exceptions}>
            {(each) => (
              <li>
                <time datetime={each.date}>{shortDate.format(noon(each.date))}</time>, {each.label}: {each.closed ? "closed" : each.opens && each.closes ? `${clockTime(each.opens)} to ${clockTime(each.closes)}` : "usual hours"}
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}

/**
 * The body of a page: what its type shows from its own fields, around its blocks.
 * Production and the editor preview both render pages through this component.
 */
export default function PageView(props: { type: string; fields: Record<string, unknown>; children: JSX.Element }) {
  const field = <T,>(name: string) => props.fields[name] as T | undefined;
  return (
    <Switch fallback={<>{props.children}</>}>
      <Match when={props.type === "location"}>
        <article class="salt-location">
          <header class="salt-page-head" data-photo={field<ImageAsset>("photo") ? "" : undefined}>
            <Show when={field<ImageAsset>("photo")}>{(photo) => <Image class="salt-page-photo" asset={photo()} sizes="100vw" loading="eager" />}</Show>
            <div class="salt-page-head-text">
              <p class="salt-eyebrow" data-cms-edit={editable("town")}>{field<string>("town")}</p>
              <h1 data-cms-edit={editable("title")}>{field<string>("title")}</h1>
              <Show when={field<string>("tagline")}>{(tagline) => <p data-cms-edit={editable("tagline")}>{tagline()}</p>}</Show>
            </div>
          </header>
          {props.children}
          <div class="salt-location-details">
            <Show when={field<RichTextValue>("about")}>
              {(about) => (
                <section class="salt-prose" aria-label="About" data-cms-edit={editable("about")}>
                  <RichText doc={about()} sizes="40rem" />
                </section>
              )}
            </Show>
            <div class="salt-location-side">
              <section class="salt-find-us" aria-labelledby="salt-find-us">
                <h2 id="salt-find-us">Find us</h2>
                <address>
                  <span data-cms-edit={editable("street")}>{field<string>("street")}</span>
                  <br />
                  {field<string>("town")} <span data-cms-edit={editable("postcode")}>{field<string>("postcode")}</span>
                  <Show when={field<string>("phone")}>
                    {(phone) => (
                      <>
                        <br />
                        <a href={`tel:${phone().replace(/[^\d+]/g, "")}`}>{phone()}</a>
                      </>
                    )}
                  </Show>
                  <Show when={field<string>("email")}>
                    {(email) => (
                      <>
                        <br />
                        <a href={`mailto:${email()}`}>{email()}</a>
                      </>
                    )}
                  </Show>
                </address>
                <MapCard title={field<string>("title") ?? ""} map={field<{ lat: number; lng: number }>("map")} />
              </section>
              <HoursTable hours={field<Hours[]>("hours") ?? []} exceptions={field<HoursException[]>("exceptions") ?? []} />
            </div>
          </div>
        </article>
      </Match>
      <Match when={props.type === "foodMenu"}>
        <article class="salt-menu-page">
          <header class="salt-menu-head">
            <p class="salt-eyebrow">
              {SERVICE[field<string>("service") ?? ""] ?? ""}
              <Show when={field<{ title: string; path: string }>("location")}>
                {(place) => (
                  <>
                    {" "}
                    at <a href={place().path}>{place().title}</a>
                  </>
                )}
              </Show>
            </p>
            <h1 data-cms-edit={editable("title")}>{field<string>("title")}</h1>
            <Show when={field<string>("intro")}>{(intro) => <p class="salt-lede" data-cms-edit={editable("intro")}>{intro()}</p>}</Show>
          </header>
          {props.children}
        </article>
      </Match>
      <Match when={props.type === "event"}>
        <article class="salt-event-page">
          <header class="salt-event-head">
            <p class="salt-eyebrow">{field<{ title: string }>("location")?.title}</p>
            <h1 data-cms-edit={editable("title")}>{field<string>("title")}</h1>
            <Show when={field<string>("summary")}>{(summary) => <p class="salt-lede" data-cms-edit={editable("summary")}>{summary()}</p>}</Show>
            <dl class="salt-facts">
              <dt>When</dt>
              <dd>
                {longDate.format(noon(field<string>("date") ?? "2027-01-01"))}, {clockTime(field<string>("time") ?? "18:00")}
              </dd>
              <dt>Where</dt>
              <dd>
                <Show when={field<{ title: string; path: string; town: string }>("location")}>
                  {(place) => (
                    <>
                      <a href={place().path}>{place().title}</a>, {place().town}
                    </>
                  )}
                </Show>
              </dd>
              <Show when={field<number>("price")}>
                <dt>Price</dt>
                <dd>${field<number>("price")} a person</dd>
              </Show>
              <Show when={field<number>("seats")}>
                <dt>Seats</dt>
                <dd>{field<number>("seats")}</dd>
              </Show>
            </dl>
          </header>
          <Show when={field<ImageAsset>("photo")}>{(photo) => <Image class="salt-event-hero" asset={photo()} ratio="16:9" sizes="(min-width: 1080px) 60rem, 100vw" loading="eager" />}</Show>
          <Show when={field<RichTextValue>("body")}>
            {(body) => (
              <div class="salt-prose" data-cms-edit={editable("body")}>
                <RichText doc={body()} sizes="40rem" />
              </div>
            )}
          </Show>
          {props.children}
        </article>
      </Match>
    </Switch>
  );
}
