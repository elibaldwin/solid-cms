import { Icon } from "../icons/Icon";
import { SEARCH_DIALOG } from "../blocks/navigation/search-card/SearchCard";
import { Trending } from "./Trending";
import { GridItem } from "../blocks/layout/grid-item/GridItem";
import { LayoutGrid } from "../blocks/layout/layout-grid/LayoutGrid";
import { CloseButton, FloatModal } from "../shared/Dialog";

/**
 * The search dialog (SEARCH-3), as live's floating search: a form that sends its words to /search, and the trending
 * cards under it. The header's Search, the home headline's Explore and the search cards open it, with no script.
 */
export function SearchDialog(props: { terms: readonly string[] }) {
  return (
    <FloatModal id={SEARCH_DIALOG} class="uf-search-dialog" label="Search USAFacts">
      <CloseButton for={SEARCH_DIALOG} class="uf-search-dialog-close" label="Close search" />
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
    </FloatModal>
  );
}
