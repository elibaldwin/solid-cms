import { Icon } from "../../icons/Icon";
import { SEARCH_DIALOG } from "./SearchCard";
import { Trending } from "./Trending";
import { GridItem } from "../layout/GridItem";
import { LayoutGrid } from "../layout/LayoutGrid";

/**
 * The search dialog (SEARCH-3), as live's floating search: a form that sends its words to /search, and the trending
 * cards under it. The header's Search, the home headline's Explore and the search cards open it, with no script.
 */
export function SearchDialog(props: { terms: readonly string[] }) {
  return (
    <dialog id={SEARCH_DIALOG} class="uf-search-dialog" closedby="any" aria-label="Search USAFacts">
      <button type="button" class="uf-search-dialog-close" command="close" commandfor={SEARCH_DIALOG} aria-label="Close search">
        <Icon name="close-16" />
      </button>
      <LayoutGrid class="uf-search-dialog-body">
        <GridItem class="uf-search-dialog-inner" desktop={{ col: "2 / 12" }}>
          <div class="uf-search-dialog-row">
            <form class="uf-search-dialog-form" action="/search" method="get" role="search">
              <input class="uf-search-dialog-input body-md md:body-lg" name="query" type="text" inputmode="search" enterkeyhint="search" placeholder="Ask a question or search" aria-label="Ask a question or search" />
              <button type="submit" class="uf-search-submit" aria-label="Submit search">
                <Icon name="search-22" />
              </button>
            </form>
            <button type="button" class="uf-search-dialog-cancel headlines-s" command="close" commandfor={SEARCH_DIALOG}>
              Cancel
            </button>
          </div>
          <div class="uf-search-dialog-trending">
            <Trending terms={props.terms} />
          </div>
        </GridItem>
      </LayoutGrid>
    </dialog>
  );
}
