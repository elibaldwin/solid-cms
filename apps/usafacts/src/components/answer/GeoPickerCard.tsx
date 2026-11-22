import { Show } from "solid-js";
import { ButtonIcon } from "../button/look";
import { placeGroups, placeKinds } from "./LocationPicker";
import { PickerPanel } from "./TitlePicker";

/**
 * PICK-1's picker as a card: it asks the reader to change location, and its button opens the list of the other places
 * the question is answered for. No script: a disclosure element. With one place, there is no card.
 */
export default function GeoPickerCard(props: { siblings?: unknown; top?: unknown; id?: string; class?: string }) {
  const groups = () => placeGroups(props.siblings, props.top);
  const places = () => new Set(groups().flatMap((group) => group.items.map((item) => item.path))).size;
  const kinds = () => placeKinds(props.siblings);
  return (
    <Show when={places() > 1}>
      <div id={props.id} class={["uf-picker-card", props.class]}>
        <svg class="uf-picker-card-icon" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 43s13-13.2 13-23a13 13 0 0 0-26 0c0 9.8 13 23 13 23z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" />
          <circle cx="24" cy="20" r="5" fill="none" stroke="currentColor" stroke-width="2.5" />
        </svg>
        <h3 class="uf-picker-card-text">{kinds() ? `Change location to see this data for another ${kinds()}.` : "Change location to see this data for other areas."}</h3>
        <details class="uf-picker-card-picker">
          <summary class="uf-btn" data-look="outline-on-grey">
            <ButtonIcon name="search" />
            <span>Find new location</span>
          </summary>
          <PickerPanel groups={groups()} label="Choose a location" />
        </details>
      </div>
    </Show>
  );
}
