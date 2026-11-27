import { For, Show } from "solid-js";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { linksOf } from "./links";
import { publicHref } from "../../links";
import { Icon } from "../../icons/Icon";
import { Panel } from "../modal/Panel";
import { MOTION_SCRIPT } from "../modal/motion";
import { part } from "../../fidelity";
import { InertSignUp } from "../newsletter/newsletter";
import { SEARCH_DIALOG } from "../search/SearchCard";
import { SearchDialog } from "../search/SearchDialog";
import { exampleTerms } from "../search/Trending";

export interface SiteHeaderProps {
  newsletterText?: string;
  newsletterSecondaryText?: RichTextValue;
  topics?: unknown;
  more?: unknown;
  mobileTopicsTitle?: string;
  mobileTopics?: unknown;
  mobileMore?: unknown;
  /** The imported search examples, whose terms the search dialog offers (SEARCH-3). */
  examples?: unknown;
}

/**
 * The site's header (SHELL-1): the logo, the topics with the rest under "More", About, Subscribe and Search. On a
 * phone, a menu with the topics and the other links. No script: the menus are disclosure elements. Subscribe opens
 * a sheet with the sign-up form, inert as the footer's (QUIET-3), and Search opens the search dialog (SEARCH-3).
 */
/**
 * The live menus end with "Ask the data", a link to the AI chat (ask-data-link.tsx). The chat isn't called here
 * (QUIET-3), so it is drawn as the others are and says so when pressed.
 */
function AskTheData(props: { id: string }) {
  return (
    <>
      <button type="button" class="uf-ask-data" command="show-popover" commandfor={props.id}>
        Ask the data
      </button>
      <p class="uf-signup-note body-md" id={props.id} popover="auto" role="status">
        Ask the data isn't available in this demo.
      </p>
    </>
  );
}

/**
 * MATCH-8: an open dropdown ("More", a chart's downloads) closes as the live ones do, on Escape (focus back on what
 * opened it) and on a press outside it. A details element does neither by itself. Written with no "<" or "&", which a text child would escape.
 */
const DISMISS = `(function () {
  function open() { return document.querySelector("details[data-dismiss][open]"); }
  document.addEventListener("keydown", function (event) {
    var more = open();
    if (event.key !== "Escape" || !more) return;
    more.open = false;
    more.querySelector("summary").focus();
  });
  document.addEventListener("click", function (event) {
    var more = open();
    if (!more || more.contains(event.target)) return;
    more.open = false;
  });
})();`;

/**
 * MATCH-8, appendix B's "Header on scroll" (header-scroll-observer.tsx): scrolling down past 80 px slides the header
 * away, inert while hidden; scrolling up brings it back. No "<" or "&", which a text child would escape.
 */
const SLIDE = `(function () {
  var header = document.querySelector("header.uf-header");
  if (!header) return;
  var last = window.scrollY;
  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    if (y > last + 5) {
      if (y > 80) {
        header.setAttribute("data-hidden", "");
        header.inert = true;
      }
    } else if (last - 5 > y) {
      header.removeAttribute("data-hidden");
      header.inert = false;
    }
    last = y;
  }, { passive: true });
})();`;

export default function SiteHeader(props: SiteHeaderProps) {
  // "About" has a link of its own beside the menu.
  const topics = () => linksOf(props.topics).filter((link) => !/about/i.test(link.title));
  return (
    <header class="uf-header" {...part("header")}>
      <div class="uf-header-bar">
        <a class="uf-logo" href="/" aria-label="USAFacts home">
          <Icon name="usafacts-logo-basic" />
        </a>
        <nav class="uf-nav" aria-label="Topics">
          <ul class="uf-nav-topics">
            <For each={topics()}>
              {(link) => (
                <li>
                  <a href={publicHref(link.url)}>{link.title}</a>
                </li>
              )}
            </For>
          </ul>
          <details class="uf-nav-more" data-dismiss="">
            <summary>
              More
              <Icon name="arrow-down-inline" />
            </summary>
            <ul class="uf-popover">
              <For each={topics()}>
                {(link) => (
                  <li class="uf-nav-overflow">
                    <a href={publicHref(link.url)}>{link.title}</a>
                  </li>
                )}
              </For>
              <Show when={linksOf(props.more).length > 0}>
                <li class="uf-rule" role="separator" />
              </Show>
              <For each={linksOf(props.more)}>
                {(link) => (
                  <li>
                    <a href={publicHref(link.url)}>{link.title}</a>
                  </li>
                )}
              </For>
              <li>
                <AskTheData id="uf-ask-note" />
              </li>
            </ul>
          </details>
          <script>{DISMISS}</script>
          <script>{SLIDE}</script>
          {/* oxlint-disable-next-line solid/no-innerhtml -- the app's own script (ANIM-3). */}
          <script innerHTML={MOTION_SCRIPT} />
        </nav>
        <div class="uf-header-end">
          <a class="uf-header-about" href="/about-usafacts">
            About
          </a>
          <span class="uf-header-rule" aria-hidden="true" />
          <button type="button" class="uf-subscribe" command="show-modal" commandfor="uf-subscribe-sheet" aria-haspopup="dialog">
            Subscribe
          </button>
          <Panel id="uf-subscribe-sheet" side="right" fit class="uf-subscribe-sheet" label="Subscribe">
            <div class="uf-subscribe-body">
              <Icon name="letter-80" class="uf-subscribe-letter" />
              <Show when={props.newsletterText}>
                <h3 class="uf-subscribe-title display-2">{props.newsletterText}</h3>
              </Show>
              <Show when={props.newsletterSecondaryText}>
                <div class="uf-rich-text uf-subscribe-text">
                  <RichText doc={props.newsletterSecondaryText} />
                </div>
              </Show>
            </div>
            <div class="uf-subscribe-form">
              <InertSignUp id="uf-header-signup" look="raised" />
            </div>
          </Panel>
          <button type="button" class="uf-search" aria-label="Search" command="show-modal" commandfor={SEARCH_DIALOG} aria-haspopup="dialog">
            <Icon name="search-16" />
          </button>
        </div>
        <button type="button" class="uf-search uf-search-phone" aria-label="Search" command="show-modal" commandfor={SEARCH_DIALOG} aria-haspopup="dialog">
          <Icon name="search-22" />
        </button>
        <button type="button" class="uf-menu-button" command="show-modal" commandfor="uf-menu-sheet" aria-haspopup="dialog" aria-label="Menu">
          <Icon name="menu-22" />
        </button>
        {/* The live phone menu (nav-mobile.tsx): a dialog over the whole screen from the left. */}
        <dialog id="uf-menu-sheet" class="uf-modal uf-menu-sheet" data-side="left" closedby="any" aria-labelledby="uf-menu-title">
          <div class="uf-modal-head uf-menu-head">
            <span />
            <button type="button" class="uf-modal-close" data-look="ring" command="close" commandfor="uf-menu-sheet" aria-label="Close">
              <Icon name="close-16" />
            </button>
          </div>
          <nav class="uf-menu-body" aria-label="Menu">
            <h4 class="uf-menu-title display-3" id="uf-menu-title">
              {props.mobileTopicsTitle || "Menu"}
            </h4>
            <For each={linksOf(props.mobileTopics)}>
              {(link) => (
                <>
                  <a class="uf-menu-topic body-lg" href={publicHref(link.url)}>
                    {link.title}
                  </a>
                  <hr />
                </>
              )}
            </For>
            <For each={linksOf(props.mobileMore)}>
              {(link, at) => (
                <>
                  <Show when={at() === linksOf(props.mobileMore).length - 1}>
                    <div class="uf-menu-link display-3">
                      <AskTheData id="uf-ask-note-phone" />
                    </div>
                  </Show>
                  <a class="uf-menu-link display-3" href={publicHref(link.url)}>
                    {link.title}
                  </a>
                </>
              )}
            </For>
            <Show when={props.newsletterText}>
              <div class="uf-menu-ask">
                <h4 class="display-3">{props.newsletterText}</h4>
                <InertSignUp id="uf-menu-signup" look="raised" />
              </div>
            </Show>
          </nav>
        </dialog>
        <SearchDialog terms={exampleTerms(props.examples)} />
      </div>
    </header>
  );
}
