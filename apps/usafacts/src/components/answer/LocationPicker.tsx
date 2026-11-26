import type { JSX } from "@solidjs/web";
import TitlePicker from "./TitlePicker";
import { placeBlock, placeKinds, placeSections } from "./places";

export type { Place } from "./places";

/** What the place picker says when nothing matches, as the live one. */
export const placeMissing = (siblings: unknown) => ({ lead: "Sorry, that location isn't available", rest: ` in this particular dataset. Try searching for another ${placeKinds(siblings) || "location"}.` });
const capital = (text: string) => (text ? text[0]!.toUpperCase() + text.slice(1) : text);

/**
 * A title with its place as a picker (PICK-1): the place opens the live first list of the other places this question is
 * answered for, each a link to its page, and the search finds any of them (PLACES).
 */
export default function LocationPicker(props: { titleHtml?: string; title?: string; siblings?: unknown; top?: unknown }): JSX.Element {
  return (
    <TitlePicker
      titleHtml={props.titleHtml}
      title={props.title}
      groups={placeSections(props.siblings, props.top)}
      label="Choose a location"
      hint={capital(placeKinds(props.siblings))}
      places={placeBlock(props.siblings)}
      missing={placeMissing(props.siblings)}
    />
  );
}
