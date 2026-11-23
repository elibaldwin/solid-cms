import { For, Show } from "solid-js";
import { linksOf } from "./links";
import { publicHref } from "../../links";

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
 * The site's footer (SHELL-1): the statement and its button, the newsletter's text, two lists of links, the social
 * links and the legal ones. Signing up is off in this demo (QUIET-3), so the form isn't drawn: its text says so.
 */
export default function SiteFooter(props: SiteFooterProps) {
  return (
    <footer id="site-footer" class="uf-footer">
      <section class="uf-footer-lead">
        <p class="uf-wordmark uf-wordmark-large" aria-hidden="true">
          USAFacts
        </p>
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
          <p class="uf-note">Sign-up is off in this demo.</p>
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
                  <a href={publicHref(link.url)} rel="noopener">
                    {link.title}
                  </a>
                </li>
              )}
            </For>
          </ul>
        </nav>
        <div class="uf-footer-legal">
          <span>© {new Date().getFullYear()} USAFacts. All rights reserved.</span>
          <For each={linksOf(props.legal)}>{(link) => <a href={publicHref(link.url)}>{link.title}</a>}</For>
        </div>
      </div>
    </footer>
  );
}
