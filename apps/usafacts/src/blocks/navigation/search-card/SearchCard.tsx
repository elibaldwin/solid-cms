import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";
import { Icon } from "../../../icons/Icon";

/** The id of the search dialog the header draws on every page (SEARCH-3): what each way into search opens. */
export const SEARCH_DIALOG = "uf-search-dialog";

const EXAMPLES = ["How much does the federal government spend?", "New Jersey minimum wage", "US population by state"];

/**
 * The search card (SEARCH-3): what to look for, and a search bar cycling through its examples, its own or the live
 * card's defaults, fading with no script. Pressed, it opens the site's search dialog, as the live card does.
 */
export function SearchCardButton(props: { heading?: string; description?: string; examples: (string | undefined)[]; edit: { heading: string; description: string } }) {
  const examples = () => {
    const own = props.examples.filter((example): example is string => Boolean(example?.trim())).slice(0, 3);
    return own.length > 0 ? own : EXAMPLES;
  };
  const heading = () => props.heading?.trim() || "Find the data you need for your work";
  return (
    <button type="button" class="uf-help-search" command="show-modal" commandfor={SEARCH_DIALOG} aria-haspopup="dialog" aria-label={heading()}>
      <Icon name="search-64" class="uf-help-search-glass" />
      <span class="uf-help-search-text">
        <span class="uf-help-search-heading display-4" data-cms-edit={editable(props.edit.heading)}>
          {heading()}
        </span>
        <Show when={props.description?.trim()}>
          <span class="uf-help-search-description body-lg" data-cms-edit={editable(props.edit.description)}>
            {props.description}
          </span>
        </Show>
      </span>
      <span class="uf-help-search-bar" aria-hidden="true">
        <span class="uf-help-search-examples body-lg" data-count={examples().length}>
          <For each={examples()}>{(example) => <span class="uf-help-search-example">{example}</span>}</For>
        </span>
        <Icon name="search-22" class="uf-btn-icon" />
      </span>
    </button>
  );
}

/** The Search Card block, on its own. */
export default function SearchCard(props: { heading?: string; description?: string; example1?: string; example2?: string; example3?: string; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-search-card", props.class]}>
      <SearchCardButton heading={props.heading} description={props.description} examples={[props.example1, props.example2, props.example3]} edit={{ heading: "heading", description: "description" }} />
    </div>
  );
}
