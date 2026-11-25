import { createUniqueId, Show } from "solid-js";
import { placeGroups, placeKinds } from "./LocationPicker";
import { PickerSheet } from "./TitlePicker";
import { Icon } from "../../icons/Icon";

/**
 * PICK-1's picker as a card: it asks the reader to change location, and its button opens the list of the other places
 * the question is answered for, in the title picker's panel (MATCH-8). No script: an invoker command. With one place, there is no card.
 */
export default function GeoPickerCard(props: { siblings?: unknown; top?: unknown; id?: string; class?: string }) {
  const groups = () => placeGroups(props.siblings, props.top);
  const places = () => new Set(groups().flatMap((group) => group.items.map((item) => item.path))).size;
  const kinds = () => placeKinds(props.siblings);
  // The live card's list has the places by kind, without the top ones the title's list leads with.
  const listGroups = () => placeGroups(props.siblings, undefined).map((group) => ({ ...group, kind: group.kind && group.kind[0]!.toUpperCase() + group.kind.slice(1) }));
  const sheet = `uf-pick-card-${createUniqueId()}`;
  return (
    <Show when={places() > 1}>
      <div id={props.id} class={["uf-picker-card", props.class]}>
        <Icon name="location-48" class="uf-picker-card-icon" />
        <h3 class="uf-picker-card-text">{kinds() ? `Change location to see this data for another ${kinds()}.` : "Change location to see this data for other areas."}</h3>
        <button type="button" class="uf-btn uf-picker-card-open" data-look="outline-on-grey" command="show-modal" commandfor={sheet} aria-haspopup="dialog">
          <Icon name="search-22" class="uf-btn-icon" />
          <span>Find new location</span>
        </button>
        <PickerSheet id={sheet} groups={listGroups()} label="Choose a location" hint={kinds() ? kinds()[0]!.toUpperCase() + kinds().slice(1) : undefined} />
      </div>
    </Show>
  );
}
