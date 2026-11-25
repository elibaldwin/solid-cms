import { Show } from "solid-js";
import { placeGroups, placeKinds } from "./LocationPicker";
import { PickerPanel } from "./TitlePicker";
import { Icon } from "../../icons/Icon";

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
        <Icon name="location-48" class="uf-picker-card-icon" />
        <h3 class="uf-picker-card-text">{kinds() ? `Change location to see this data for another ${kinds()}.` : "Change location to see this data for other areas."}</h3>
        <details class="uf-picker-card-picker">
          <summary class="uf-btn" data-look="outline-on-grey">
            <Icon name="search-22" class="uf-btn-icon" />
            <span>Find new location</span>
          </summary>
          <PickerPanel groups={groups()} label="Choose a location" />
        </details>
      </div>
    </Show>
  );
}
