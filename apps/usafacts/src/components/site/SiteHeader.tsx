import { For, Show } from "solid-js";
import { linksOf } from "./links";
import { publicHref } from "../../links";

export interface SiteHeaderProps {
  newsletterText?: string;
  topics?: unknown;
  more?: unknown;
  mobileTopicsTitle?: string;
  mobileTopics?: unknown;
  mobileMore?: unknown;
}

/**
 * The site's header (SHELL-1): the wordmark, the topics with the rest under "More", About, Subscribe and Search. On a
 * phone, a menu with the topics and the other links. No script: the menus are disclosure elements. Subscribe shows
 * its text and says sign-up is off here, and Search opens nothing (QUIET-3).
 */
export default function SiteHeader(props: SiteHeaderProps) {
  // "About" has a link of its own beside the menu.
  const topics = () => linksOf(props.topics).filter((link) => !/about/i.test(link.title));
  return (
    <header class="uf-header">
      <div class="uf-header-bar">
        <a class="uf-wordmark" href="/" aria-label="USAFacts home">
          USAFacts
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
          <details class="uf-nav-more">
            <summary>More</summary>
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
            </ul>
          </details>
        </nav>
        <div class="uf-header-end">
          <a class="uf-header-about" href="/about-usafacts">
            About
          </a>
          <details class="uf-subscribe">
            <summary>Subscribe</summary>
            <div class="uf-popover">
              <p>{props.newsletterText}</p>
              <p class="uf-note">Sign-up is off in this demo.</p>
            </div>
          </details>
          <button type="button" class="uf-search" aria-label="Search" title="Search isn't available in this demo." aria-disabled="true">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4.5 4.5" />
            </svg>
          </button>
        </div>
        <button type="button" class="uf-search uf-search-phone" aria-label="Search" title="Search isn't available in this demo." aria-disabled="true">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" />
          </svg>
        </button>
        <details class="uf-menu">
          <summary aria-label="Menu">
            <span class="uf-menu-bars" aria-hidden="true" />
          </summary>
          <nav class="uf-menu-panel" aria-label="Menu">
            <Show when={props.mobileTopicsTitle}>
              <p class="uf-menu-title">{props.mobileTopicsTitle}</p>
            </Show>
            <ul>
              <For each={linksOf(props.mobileTopics)}>
                {(link) => (
                  <li>
                    <a href={publicHref(link.url)}>{link.title}</a>
                  </li>
                )}
              </For>
            </ul>
            <ul class="uf-menu-more">
              <For each={linksOf(props.mobileMore)}>
                {(link) => (
                  <li>
                    <a href={publicHref(link.url)}>{link.title}</a>
                  </li>
                )}
              </For>
            </ul>
          </nav>
        </details>
      </div>
    </header>
  );
}
