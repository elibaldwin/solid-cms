import { PageIsland, shared } from "@cms/solid";
import type { JSX } from "@solidjs/web";
import { islands } from "../../../islands";
import type { PickMissing } from "./Picker";
import type { PlaceBlock } from "./places";

/**
 * The pickers' sheet as an island (ISLAND-3), over its first list as static children (ISLAND-1); the question's places
 * are a value the page holds once, however many pickers draw them (ISLAND-2).
 */
export function PickerIsland(props: { id: string; label: string; hint: string; places?: PlaceBlock; missing: PickMissing; motion?: "seo"; children: JSX.Element }): JSX.Element {
  const values = {
    get id() {
      return props.id;
    },
    get label() {
      return props.label;
    },
    get hint() {
      return props.hint;
    },
    get places() {
      return props.places ? shared("places", props.places) : undefined;
    },
    get missing() {
      return props.missing;
    },
    get motion() {
      return props.motion;
    },
  };
  return (
    <PageIsland id={props.id} type="Picker" impl={islands.Picker as never} props={values}>
      {props.children}
    </PageIsland>
  );
}
