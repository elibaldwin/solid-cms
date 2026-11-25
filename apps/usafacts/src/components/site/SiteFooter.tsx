import { For, Show } from "solid-js";
import { linksOf } from "./links";
import { publicHref } from "../../links";
import { Icon } from "../../icons/Icon";
import { socialIconName } from "../../icons/set";
import { part } from "../../fidelity";
import { InertSignUp } from "../newsletter/newsletter";

export interface SiteFooterProps {
  statement?: string;
  button?: { title?: string; url?: string };
  newsletterText?: string;
  browseTitle?: string;
  browse?: unknown;
  moreTitle?: string;
  more?: unknown;
  social?: unknown;
  legal?: unknown;
}

/**
 * The site's footer (SHELL-1): the logo, the statement and its button, the newsletter's text, two lists of links, the social
 * links, each drawn as its site's icon, and the legal ones. Signing up is off in this demo (QUIET-3), so the form isn't drawn: its text says so.
 */
export default function SiteFooter(props: SiteFooterProps) {
  return (
    <footer id="site-footer" class="uf-footer" {...part("footer")}>
      <section class="uf-footer-lead">
        <Icon name="usafacts-logo" class="uf-footer-logo" />
        <h2 class="uf-footer-statement">{props.statement}</h2>
        <Show when={props.button?.title && props.button.url}>
          <a class="uf-button" href={publicHref(props.button!.url)}>
            {props.button!.title}
          </a>
        </Show>
      </section>
      <div class="uf-footer-grid">
        <section class="uf-footer-subscribe" aria-labelledby="uf-footer-subscribe">
          <h3 id="uf-footer-subscribe">Subscribe</h3>
          <p>{props.newsletterText}</p>
          <InertSignUp id="uf-footer-signup" look="raised" />
        </section>
        <nav class="uf-footer-list" aria-label={props.browseTitle ?? "Browse"}>
          <h3>{props.browseTitle}</h3>
          <ul>
            <For each={linksOf(props.browse)}>
              {(link) => (
                <li>
                  <a href={publicHref(link.url)}>{link.title}</a>
                </li>
              )}
            </For>
          </ul>
        </nav>
        <nav class="uf-footer-list" aria-label={props.moreTitle ?? "More"}>
          <h3>{props.moreTitle}</h3>
          <ul>
            <For each={linksOf(props.more)}>
              {(link) => (
                <li>
                  <a href={publicHref(link.url)}>{link.title}</a>
                </li>
              )}
            </For>
          </ul>
        </nav>
        <nav class="uf-footer-social" aria-label="USAFacts elsewhere">
          <ul>
            <For each={linksOf(props.social)}>
              {(link) => (
                <li>
                  <Show
                    when={socialIconName(link.url)}
                    fallback={
                      <a href={publicHref(link.url)} rel="noopener">
                        {link.title}
                      </a>
                    }
                  >
                    {(name) => (
                      <a class="uf-footer-social-link" href={publicHref(link.url)} rel="noopener">
                        <Icon name={name()} />
                        <span class="uf-visually-hidden">{link.title}</span>
                      </a>
                    )}
                  </Show>
                </li>
              )}
            </For>
          </ul>
        </nav>
        <div class="uf-footer-legal">
          <span>© {new Date().getFullYear()} USAFacts. All rights reserved.</span>
          <For each={linksOf(props.legal)}>{(link) => <a href={publicHref(link.url)}>{link.title}</a>}</For>
          <button type="button" class="uf-footer-consent" command="show-popover" commandfor="uf-footer-consent-note">
            Consent Preferences
          </button>
          <p class="uf-signup-note" id="uf-footer-consent-note" popover="auto" role="status">
            This demo doesn't set cookies, so there's nothing to choose.
          </p>
        </div>
      </div>
    </footer>
  );
}
