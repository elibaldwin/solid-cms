import type { Availability } from "../../reservations/schedule";
import { For, Match, Show, Switch, createEffect, createMemo, createSignal } from "solid-js";
import { clockTime } from "../hours";
import { reservation } from "../reservation/store";

interface Place {
  id: string;
  title: string;
  town: string;
  availability?: Availability | string | null;
}
type Step = "location" | "time" | "details" | "confirmed";

const dayLabel = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const showDate = (date: string, format = dayLabel) => format.format(new Date(`${date}T12:00:00Z`));
const PARTY = [1, 2, 3, 4, 5, 6, 7, 8];

/**
 * One step of booking a table. Each step is a page an editor composed, with this island on it; the choices made so
 * far are kept in the browser between steps (reservation/store.ts). Free tables come from the reservation service,
 * read with the page: one call for every restaurant the page shows.
 */
export default function Reservation(props: { step: Step; next?: { href: string | null }; back?: { href: string | null }; locations: { items: Place[] }; class?: string; id?: string }) {
  const [problem, setProblem] = createSignal("");
  const [reference, setReference] = createSignal("");
  // Once in the browser: the choices from earlier steps, and what the address says. Until then (and on the server),
  // nothing is chosen, which is what the server rendered.
  createEffect(
    () => props.step,
    (step) => {
      reservation.load();
      const params = new URLSearchParams(location.search);
      const said = params.get("problem");
      if (said) setProblem(said === "missing" ? "Some details were missing. Please fill in your name and email." : said);
      if (step === "confirmed") {
        setReference(params.get("reference") ?? "");
        // The choices stay on screen; the next booking starts from nothing.
        sessionStorage.removeItem("saltgrass-reservation");
      }
    },
  );
  const chosen = () => reservation.progress();
  const places = () => props.locations.items;
  const availabilityOf = (place: Place | undefined) => (place && typeof place.availability === "object" ? (place.availability ?? undefined) : undefined);
  const place = createMemo(() => places().find((each) => availabilityOf(each)?.location === chosen().location));
  const party = () => chosen().party ?? 2;
  const days = createMemo(() => availabilityOf(place())?.days ?? []);
  const day = createMemo(() => days().find((each) => each.date === chosen().date));
  const nextFree = (each: Place) => {
    for (const option of availabilityOf(each)?.days ?? []) {
      const time = option.times.find((slot) => slot.maxParty >= 2);
      if (time) return `${showDate(option.date)}, ${clockTime(time.time)}`;
    }
    return undefined;
  };
  const complete = () => Boolean(chosen().location && chosen().date && chosen().time);
  const summary = () => (place() && chosen().date && chosen().time ? `${party()} ${party() === 1 ? "guest" : "guests"} at ${place()!.title}, ${showDate(chosen().date!, longDay)} at ${clockTime(chosen().time!)}` : "");

  const Continue = (continueProps: { when: boolean; label: string }) => (
    <div class="salt-step-actions">
      <Show when={props.back?.href}>{(href) => <a href={href()} class="salt-button salt-button-quiet">Back</a>}</Show>
      <Show when={continueProps.when && props.next?.href} fallback={<button type="button" class="salt-button" disabled>{continueProps.label}</button>}>
        <a href={props.next!.href!} class="salt-button">
          {continueProps.label}
        </a>
      </Show>
    </div>
  );

  return (
    <section id={props.id} class={["salt-reservation", props.class]} aria-label="Book a table" data-step={props.step}>
      <Switch>
        <Match when={props.step === "location"}>
          <fieldset class="salt-choices">
            <legend>Where would you like to eat?</legend>
            <For each={places()}>
              {(each) => {
                const id = () => availabilityOf(each)?.location ?? each.id;
                return (
                  <label class="salt-choice">
                    <input type="radio" name="location" value={id()} checked={chosen().location === id()} onChange={() => reservation.choose({ location: id() })} />
                    <span class="salt-choice-title">{each.title}</span>
                    <span class="salt-muted">{each.town}</span>
                    <Show when={nextFree(each)}>{(free) => <span class="salt-choice-note">Next table for two: {free()}</span>}</Show>
                  </label>
                );
              }}
            </For>
          </fieldset>
          <Continue when={Boolean(chosen().location)} label="Choose a time" />
        </Match>
        <Match when={props.step === "time"}>
          <Show when={place()} fallback={<p class="salt-empty">First, <a href={props.back?.href ?? "/reserve"}>choose a restaurant</a>.</p>}>
            {(here) => (
              <>
                <p class="salt-step-where">
                  At <strong>{here().title}</strong>, {here().town}
                </p>
                <label class="salt-field">
                  <span>Party size</span>
                  <select value={String(party())} onChange={(event) => reservation.choose({ party: Number(event.currentTarget.value) })}>
                    <For each={PARTY}>{(size) => <option value={String(size)}>{size === 1 ? "1 guest" : `${size} guests`}</option>}</For>
                  </select>
                </label>
                <p class="salt-muted salt-small">For more than eight, ask us about private dining.</p>
                <fieldset class="salt-choices salt-days">
                  <legend>Day</legend>
                  <For each={days()}>
                    {(option) => (
                      <button type="button" class="salt-chip" aria-pressed={chosen().date === option.date ? "true" : "false"} onClick={() => reservation.choose({ date: option.date })}>
                        {showDate(option.date)}
                      </button>
                    )}
                  </For>
                </fieldset>
                <Show when={day()}>
                  {(today) => (
                    <fieldset class="salt-choices salt-times">
                      <legend>Time on {showDate(today().date, longDay)}</legend>
                      <For each={today().times}>
                        {(slot) => (
                          <button type="button" class="salt-chip" disabled={slot.maxParty < party()} aria-pressed={chosen().time === slot.time ? "true" : "false"} onClick={() => reservation.choose({ time: slot.time })}>
                            {clockTime(slot.time)}
                          </button>
                        )}
                      </For>
                    </fieldset>
                  )}
                </Show>
              </>
            )}
          </Show>
          <Continue when={complete()} label="Your details" />
        </Match>
        <Match when={props.step === "details"}>
          <Show when={complete() && place()} fallback={<p class="salt-empty">Choose <a href="/reserve">a restaurant</a> and a time first.</p>}>
            <p class="salt-step-where">{summary()}</p>
            <Show when={problem()}>
              <p class="salt-problem" role="alert">
                {problem()}
              </p>
            </Show>
            <form class="salt-form" method="post" action="/reserve/book">
              <input type="hidden" name="location" value={chosen().location ?? ""} />
              <input type="hidden" name="date" value={chosen().date ?? ""} />
              <input type="hidden" name="time" value={chosen().time ?? ""} />
              <input type="hidden" name="party" value={String(party())} />
              <label>
                Name
                <input name="name" autocomplete="name" required />
              </label>
              <label>
                Email
                <input name="email" type="email" autocomplete="email" required />
              </label>
              <label>
                Phone <span class="salt-muted">(optional)</span>
                <input name="phone" type="tel" autocomplete="tel" />
              </label>
              <label>
                Anything we should know? <span class="salt-muted">(optional)</span>
                <textarea name="notes" rows="3" />
              </label>
              <div class="salt-step-actions">
                <Show when={props.back?.href}>{(href) => <a href={href()} class="salt-button salt-button-quiet">Back</a>}</Show>
                <button type="submit" class="salt-button">
                  Book the table
                </button>
              </div>
            </form>
          </Show>
        </Match>
        <Match when={props.step === "confirmed"}>
          <Show when={reference()} fallback={<p class="salt-empty">No booking to show. <a href="/reserve">Book a table</a>.</p>}>
            <p class="salt-confirmation">Booking {reference()}</p>
            <Show when={summary()}>
              <p>{summary()}.</p>
            </Show>
          </Show>
        </Match>
      </Switch>
    </section>
  );
}
