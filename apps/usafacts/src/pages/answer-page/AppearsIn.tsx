import { part } from "../../measuring/fidelity";
import GuidesList, { type GuideLink } from "../shared/GuidesList";

/** The guides that include this page (SHELL-2), from the page type's query, as the guide cards the live site draws. */
export default function AppearsIn(props: { guides?: unknown }) {
  return <GuidesList class="uf-appears-in" heading="Appears in" guides={(props.guides as { items?: GuideLink[] } | undefined)?.items ?? []} mark={part("parent-guides")} />;
}
