import { editable } from "@cms/solid/edit";
import type { ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { bannerTheme, bannerIconUrl } from "../../design/theme";
import { publicHref } from "../../shared/links";
import { part } from "../../measuring/fidelity";
import { BannerWaves } from "../shared/TitleBanner";
import { BreadcrumbLd, currentPath } from "../../head/ld";

export interface Crumb {
  title: string;
  url: string;
}

/**
 * An article's page banner (SHELL-4): its theme's colors and wave, the trail, the headline and summary, and the icon.
 * It is the answer page's banner, in the same classes; the article's carries the summary under the title.
 */
export default function PageBanner(props: { title: string; description?: string; theme?: string; icon?: ImageAsset; trail: readonly Crumb[] }) {
  return (
    <div class="uf-banner uf-article-banner" data-theme={bannerTheme(props.theme)} {...part("banner")}>
      <BannerWaves />
      <div class="uf-banner-inner">
        <div class="uf-banner-text">
          <Show when={props.trail.length > 0}>
            <nav class="uf-trail" aria-label="Breadcrumb">
              <ol class="eyebrow">
                <For each={props.trail}>
                  {(link) => (
                    <li>
                      <a href={publicHref(link.url)}>{link.title}</a>
                    </li>
                  )}
                </For>
              </ol>
              <BreadcrumbLd trail={props.trail} current={{ title: props.title, url: currentPath() }} />
            </nav>
          </Show>
          <h1 class="uf-banner-title" data-cms-edit={editable("title")}>
            {props.title}
          </h1>
          <Show when={props.description}>
            <p class="uf-banner-summary display-3" data-cms-edit={editable("description")}>
              {props.description}
            </p>
          </Show>
        </div>
        <Show when={props.icon?.url}>{(url) => <img class="uf-banner-icon" src={bannerIconUrl(bannerTheme(props.theme) ?? "indigo", url())} alt="" />}</Show>
      </div>
    </div>
  );
}
