import type { ImageAsset } from "@cms/solid/image";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { useShell } from "./shell";

const THEMES = new Set(["indigo", "green", "purple", "lavender", "blue", "dark-magenta", "brand-content"]);

export interface PageBanner {
  pageBannerIcon?: ImageAsset;
  pageBannerTheme?: string;
}

/**
 * A page's title, as its title block draws it (SHELL-2, SHELL-3). With a page banner set, the banner across the page,
 * in its theme, with its icon and the trail above the title; without, the title alone. The heading carries the whole
 * title as its label, since a picker in it would otherwise be read in place of the title.
 */
export default function TitleBanner(props: { pageBanner?: PageBanner; children: JSX.Element }) {
  const shell = useShell();
  const theme = () => props.pageBanner?.pageBannerTheme?.toLowerCase().replaceAll("_", "-");
  const banner = () => Boolean(props.pageBanner && (props.pageBanner.pageBannerTheme || props.pageBanner.pageBannerIcon));
  return (
    <Show
      when={banner()}
      fallback={
        <h1 class="uf-answer-title" aria-label={shell.title}>
          {props.children}
        </h1>
      }
    >
      <div class="uf-banner" data-theme={THEMES.has(theme() ?? "") ? theme() : "indigo"}>
        <div class="uf-banner-inner">
          <div class="uf-banner-text">
            <Show when={shell.trail.length > 0}>
              <nav class="uf-trail" aria-label="Breadcrumb">
                <ol>
                  <For each={shell.trail}>
                    {(link) => (
                      <li>
                        <a href={link.url}>{link.title}</a>
                      </li>
                    )}
                  </For>
                </ol>
              </nav>
            </Show>
            <h1 class="uf-banner-title" aria-label={shell.title}>
              {props.children}
            </h1>
          </div>
          <Show when={props.pageBanner?.pageBannerIcon?.url}>
            {(url) => <span class="uf-banner-icon" style={{ "--icon": `url("${url()}")` }} aria-hidden="true" />}
          </Show>
        </div>
      </div>
    </Show>
  );
}
