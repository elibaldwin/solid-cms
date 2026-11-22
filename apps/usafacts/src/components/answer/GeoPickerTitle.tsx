import type { ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";
import LocationPicker from "./LocationPicker";
import { useShell } from "./shell";

const THEMES = new Set(["indigo", "green", "purple", "lavender", "blue", "dark-magenta", "brand-content"]);

/**
 * An answer page's title (SHELL-2). With a page banner set, it is the banner across the page, in its theme, with its
 * icon and the trail above the title; without, the title alone. The location picker in the title is PICK-1's.
 */
export default function GeoPickerTitle(props: { pageBanner?: { pageBannerIcon?: ImageAsset; pageBannerTheme?: string }; siblings?: unknown; top?: unknown }) {
  const shell = useShell();
  const theme = () => props.pageBanner?.pageBannerTheme?.toLowerCase().replaceAll("_", "-");
  const banner = () => Boolean(props.pageBanner && (props.pageBanner.pageBannerTheme || props.pageBanner.pageBannerIcon));
  return (
    <Show
      when={banner()}
      fallback={
        <h1 class="uf-answer-title" aria-label={shell.title}>
          <LocationPicker titleHtml={shell.titleHtml} title={shell.title} siblings={props.siblings} top={props.top} />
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
              <LocationPicker titleHtml={shell.titleHtml} title={shell.title} siblings={props.siblings} top={props.top} />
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
