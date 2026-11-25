import { For, Show } from "solid-js";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { linksOf } from "./links";
import { publicHref } from "../../links";
import { Icon } from "../../icons/Icon";
import { part } from "../../fidelity";
import { InertSignUp } from "../newsletter/newsletter";

export interface SiteHeaderProps {
  newsletterText?: string;
  newsletterSecondaryText?: RichTextValue;
  topics?: unknown;
  more?: unknown;
  mobileTopicsTitle?: string;
  mobileTopics?: unknown;
  mobileMore?: unknown;
}

/**
 * The site's header (SHELL-1): the logo, the topics with the rest under "More", About, Subscribe and Search. On a
 * phone, a menu with the topics and the other links. No script: the menus are disclosure elements. Subscribe opens
 * a sheet with the sign-up form, inert as the footer's (QUIET-3), and Search opens nothing.
 */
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
          <details class="uf-nav-more">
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
            </ul>
          </details>
        </nav>
        <div class="uf-header-end">
          <a class="uf-header-about" href="/about-usafacts">
            About
          </a>
          <button type="button" class="uf-subscribe" command="show-modal" commandfor="uf-subscribe-sheet" aria-haspopup="dialog">
            Subscribe
          </button>
          <dialog id="uf-subscribe-sheet" class="uf-modal uf-subscribe-sheet" data-side="right" data-size="panel" closedby="any" aria-label="Subscribe">
            <div class="uf-modal-head">
              <span />
              <button type="button" class="uf-modal-close" data-look="ring" command="close" commandfor="uf-subscribe-sheet" aria-label="Close">
                <Icon name="close-16" />
              </button>
            </div>
            <div class="uf-subscribe-body">
              <Icon name="letter-80" class="uf-subscribe-letter" />
              <Show when={props.newsletterText}>
                <h3 class="uf-subscribe-title">{props.newsletterText}</h3>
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
          </dialog>
          <button type="button" class="uf-search" aria-label="Search" title="Search isn't available in this demo." aria-disabled="true">
            <Icon name="search-16" />
          </button>
        </div>
        <button type="button" class="uf-search uf-search-phone" aria-label="Search" title="Search isn't available in this demo." aria-disabled="true">
          <Icon name="search-22" />
        </button>
        <details class="uf-menu">
          <summary aria-label="Menu">
            <Icon name="menu-22" class="uf-menu-open" />
            <Icon name="close-16" class="uf-menu-close" />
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
