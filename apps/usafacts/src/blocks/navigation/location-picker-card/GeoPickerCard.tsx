import { createMemo, createUniqueId, Show } from "solid-js";
import { placeMissing } from "../picker/LocationPicker";
import { placePicker } from "../picker/places";
import { PickerSheet } from "../picker/TitlePicker";
import { Icon } from "../../../icons/Icon";

/**
 * PICK-1's picker as a card: it asks the reader to change location, and its button opens the list of the other places
 * the question is answered for, in the title picker's panel (MATCH-8). No script: an invoker command. With one place, there is no card.
 */
export default function GeoPickerCard(props: { siblings?: unknown; top?: unknown; id?: string; class?: string }) {
  const picker = createMemo(() => placePicker(props.siblings, props.top));
  const places = () => picker().groups.reduce((sum, group) => sum + (group.total ?? group.items.length), 0);
  const kinds = () => picker().kinds;
  const sheet = `uf-pick-card-${createUniqueId()}`;
  return (
    <Show when={places() > 1}>
      {/* The block is its column, as live's builder block is; the card inside reaches past it from lg up. */}
      <div id={props.id} class={["uf-picker-card-block", props.class]}>
        <div class="uf-picker-card">
          <Icon name="location-48" class="uf-picker-card-icon" />
          <h3 class="uf-picker-card-text">{kinds() ? `Change location to see this data for another ${kinds()}.` : "Change location to see this data for other areas."}</h3>
          <button type="button" class="uf-btn uf-picker-card-open" data-look="outline-on-grey" command="show-modal" commandfor={sheet} aria-haspopup="dialog">
            <Icon name="search-22" class="uf-btn-icon" />
            <span class="body-md">Find new location</span>
          </button>
          <PickerSheet id={sheet} groups={picker().groups} label="Choose a location" hint={kinds() ? kinds()[0]!.toUpperCase() + kinds().slice(1) : undefined} places={picker().places} missing={placeMissing(kinds())} />
        </div>
      </div>
    </Show>
  );
}
