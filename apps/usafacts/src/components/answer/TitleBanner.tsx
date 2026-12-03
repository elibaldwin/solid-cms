import type { ImageAsset } from "@cms/solid/image";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { tokenValue } from "../../design/token-value";
import { useShell } from "./shell";
import { publicHref } from "../../links";
import { part } from "../../fidelity";
import { Icon } from "../../icons/Icon";
import { BreadcrumbLd, currentPath } from "../../ld";

const THEMES = new Set(["indigo", "green", "purple", "lavender", "blue", "dark-magenta", "brand-content"]);

/** A banner's icon in its theme: its own black lines stay, and what it draws in currentColor takes the theme's icon color. */
export function bannerIconUrl(theme: string, url: string): string {
  const color = tokenValue(`banner.${theme}.icon`)?.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  return color && /\.svg(?:$|\?)/i.test(url) && !url.includes("?") ? `${url}?color=${color}` : url;
}

/** The wave across a banner, in its theme's wave color: one drawing for a phone, one from md, the large one from lg up. */
export function BannerWaves() {
  return (
    <>
      <Icon name="banner-wave" class="uf-banner-wave" />
      <Icon name="banner-wave-medium" class="uf-banner-wave" />
      <Icon name="banner-wave-large" class="uf-banner-wave" />
    </>
  );
}

export interface PageBanner {
  pageBannerIcon?: ImageAsset;
  pageBannerTheme?: string;
}

/**
 * A page's title, as its title block draws it (SHELL-2, SHELL-3). With a page banner set, the banner across the page,
 * in its theme, with its icon and the trail above the title; without, the title alone. The heading carries the whole
 * title as its label, since a picker in it would otherwise be read in place of the title.
 */
export default function TitleBanner(props: { pageBanner?: PageBanner; children: JSX.Element; id?: string; class?: string }) {
  const shell = useShell();
  const theme = () => props.pageBanner?.pageBannerTheme?.toLowerCase().replaceAll("_", "-");
  const themed = () => (THEMES.has(theme() ?? "") ? theme()! : "indigo");
  const iconUrl = (url: string) => bannerIconUrl(themed(), url);
  const banner = () => Boolean(props.pageBanner && (props.pageBanner.pageBannerTheme || props.pageBanner.pageBannerIcon));
  return (
    <Show
      when={banner()}
      fallback={
        <h1 id={props.id} class={["uf-answer-title", props.class]} aria-label={shell.title}>
          {props.children}
        </h1>
      }
    >
      <div id={props.id} class={["uf-banner", props.class]} data-theme={themed()} {...part("banner")}>
        <BannerWaves />
        <div class="uf-banner-inner">
          <div class="uf-banner-text">
            <Show when={shell.trail.length > 0}>
              <nav class="uf-trail" aria-label="Breadcrumb">
                <ol class="eyebrow">
                  <For each={shell.trail}>
                    {(link) => (
                      <li>
                        <a href={publicHref(link.url)}>{link.title}</a>
                      </li>
                    )}
                  </For>
                </ol>
                <BreadcrumbLd trail={shell.trail} current={{ title: shell.title ?? "", url: currentPath() }} />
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
