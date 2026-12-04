import type { JSX } from "@solidjs/web";
import { createMemo } from "solid-js";
import TitlePicker from "./TitlePicker";
import { placePicker } from "./places";

export type { Place } from "./places";

/** What the place picker says when nothing matches, as the live one, for the kinds of place it lists. */
export const placeMissing = (kinds: string) => ({ lead: "Sorry, that location isn't available", rest: ` in this particular dataset. Try searching for another ${kinds || "location"}.` });
const capital = (text: string) => (text ? text[0]!.toUpperCase() + text.slice(1) : text);

/**
 * A title with its place as a picker (PICK-1): the place opens the live first list of the other places this question is
 * answered for, each a link to its page, and the search finds any of them (PLACES).
 */
export default function LocationPicker(props: { titleHtml?: string; title?: string; siblings?: unknown; top?: unknown }): JSX.Element {
  const picker = createMemo(() => placePicker(props.siblings, props.top));
  return (
    <TitlePicker
      titleHtml={props.titleHtml}
      title={props.title}
      groups={picker().groups}
      label="Choose a location"
      hint={capital(picker().kinds)}
      places={picker().places}
      missing={placeMissing(picker().kinds)}
    />
  );
}
