import { For, Show } from "solid-js";
import { linksOf } from "./menu-links";
import { publicHref } from "../shared/links";
import { Icon } from "../icons/Icon";
import { socialIconName } from "../icons/set";
import { part } from "../measuring/fidelity";
import { InertSignUp } from "../components/newsletter/newsletter";
import { GridItem } from "../blocks/layout/grid-item/GridItem";
import { LayoutGrid } from "../blocks/layout/layout-grid/LayoutGrid";
import { thisYear } from "../shared/dates";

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
      <LayoutGrid>
        <GridItem as="section" class="uf-footer-lead">
          <Icon name="usafacts-logo" class="uf-footer-logo" />
          <h2 class="uf-footer-statement display-2">{props.statement}</h2>
          <Show when={props.button?.title && props.button.url}>
            <a class="uf-button" href={publicHref(props.button!.url)}>
              {props.button!.title}
            </a>
          </Show>
        </GridItem>
      </LayoutGrid>
      <LayoutGrid class="uf-footer-bottom" gridClass="uf-footer-grid body-sm">
        <GridItem as="section" class="uf-footer-subscribe" tablet={{ col: "1 / 4" }} desktop={{ col: "1 / 5" }} aria-labelledby="uf-footer-subscribe">
          <h3 id="uf-footer-subscribe">Subscribe</h3>
          <p class="body-md">{props.newsletterText}</p>
          <InertSignUp id="uf-footer-signup" look="raised" />
        </GridItem>
        <GridItem as="nav" class="uf-footer-list" mobile={{ col: "1 / 3" }} tablet={{ col: "5 / 7" }} desktop={{ col: "8 / 10" }} aria-label={props.browseTitle ?? "Browse"}>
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
        </GridItem>
        <GridItem as="nav" class="uf-footer-list" mobile={{ col: "3 / -1" }} tablet={{ col: "7 / -1" }} desktop={{ col: "10 / -2" }} aria-label={props.moreTitle ?? "More"}>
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
        </GridItem>
        <GridItem as="nav" class="uf-footer-social" desktop={{ col: "1 / 6" }} aria-label="USAFacts elsewhere">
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
        </GridItem>
        <GridItem class="uf-footer-legal" desktop={{ col: "6 / -1" }}>
          <span>© {thisYear()} USAFacts. All rights reserved.</span>
          <For each={linksOf(props.legal)}>{(link) => <a href={publicHref(link.url)}>{link.title}</a>}</For>
          <button type="button" class="uf-footer-consent" command="show-popover" commandfor="uf-footer-consent-note">
            Consent Preferences
          </button>
          <p class="uf-signup-note body-md" id="uf-footer-consent-note" popover="auto" role="status">
            This demo doesn't set cookies, so there's nothing to choose.
          </p>
        </GridItem>
      </LayoutGrid>
    </footer>
  );
}
