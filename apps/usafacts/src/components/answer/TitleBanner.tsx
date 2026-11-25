import type { ImageAsset } from "@cms/solid/image";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { tokenValue } from "../../design/token-value";
import { useShell } from "./shell";
import { publicHref } from "../../links";
import { part } from "../../fidelity";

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
  const themed = () => (THEMES.has(theme() ?? "") ? theme()! : "indigo");
  // The icon's own black lines stay; what it draws in currentColor takes the theme's icon color, as inline.
  const iconUrl = (url: string) => {
    const color = tokenValue(`banner.${themed()}.icon`)?.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
    return color && /\.svg(?:$|\?)/i.test(url) && !url.includes("?") ? `${url}?color=${color}` : url;
  };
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
      <div class="uf-banner" data-theme={themed()} {...part("banner")}>
        <div class="uf-banner-inner">
          <div class="uf-banner-text">
            <Show when={shell.trail.length > 0}>
              <nav class="uf-trail" aria-label="Breadcrumb">
                <ol>
                  <For each={shell.trail}>
                    {(link) => (
                      <li>
                        <a href={publicHref(link.url)}>{link.title}</a>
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
            {(url) => <img class="uf-banner-icon" src={iconUrl(url())} alt="" />}
          </Show>
        </div>
      </div>
    </Show>
  );
}
