import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { createUniqueId, For, Show } from "solid-js";
import { youtubeThumbnail } from "../../blocks/media/player";
import { publicHref } from "../../shared/links";
import { Icon } from "../../icons/Icon";

interface AssetOption {
  label?: string;
  url?: string;
  document?: string;
  destinationType?: string;
  openInNewWindow?: boolean;
}

interface AssetButton extends AssetOption {
  variant?: string;
  options?: AssetOption[];
}

interface Props {
  number?: number;
  title?: string;
  titleUrl?: string;
  titleOpenInNewWindow?: boolean;
  showDivider?: boolean;
  showTopDivider?: boolean;
  thumbnail?: ImageAsset;
  thumbnailUrl?: string;
  showWatchButton?: boolean;
  watchButtonLabel?: string;
  buttons?: unknown;
  id?: string;
  class?: string;
}

/** Where an asset's link goes: its file for a document or an image, else its address. */
const hrefOf = (option: AssetOption) => (option.destinationType === "Document" || option.destinationType === "Image" ? option.document || option.url : option.url || option.document)?.trim() || undefined;

/** A page's address as written, or YouTube's page for a video's address or its bare id. */
export function videoAware(url: string | undefined): string | undefined {
  const value = url?.trim();
  if (!value) return undefined;
  const id = /^[\w-]{11}$/.test(value) ? value : /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/.exec(value)?.[1];
  return id ? `https://www.youtube.com/watch?v=${id}` : value;
}

const buttonsOf = (value: unknown): AssetButton[] => (Array.isArray(value) ? (value as AssetButton[]) : []).filter((button) => button?.label?.trim());

function AssetLink(props: { option: AssetOption; class: string; look?: string }) {
  return (
    <a
      class={props.class}
      data-look={props.look}
      data-size={props.look ? "small" : undefined}
      href={publicHref(hrefOf(props.option))}
      target={props.option.openInNewWindow ? "_blank" : undefined}
      rel={props.option.openInNewWindow ? "noopener" : undefined}
    >
      {props.option.label}
    </a>
  );
}

/**
 * One numbered item of a list of class materials: its title, which links to its page or video, its files as buttons
 * (a menu of them opens in place, with no script), and its thumbnail with a Watch button. The live site's button that
 * downloads every file as one zip is left out: it builds the zip with a script that fetches each file.
 */
export default function AssetList(props: Props) {
  const buttons = () => buttonsOf(props.buttons);
  const titleHref = () => videoAware(props.titleUrl);
  // Its own thumbnail, else YouTube's when it links to a video there.
  const still = (): ImageAsset | undefined => props.thumbnail ?? (youtubeThumbnail(props.thumbnailUrl) ? { url: youtubeThumbnail(props.thumbnailUrl)! } : undefined);
  const thumbnailHref = () => videoAware(props.thumbnailUrl);
  const number = () => `${String(props.number ?? 1).padStart(2, "0")}.`;
  return (
    <div id={props.id} class={["uf-asset-list", props.class]} data-top={props.showTopDivider ? "" : undefined} data-bottom={props.showDivider !== false ? "" : undefined}>
      <div class="uf-asset-list-body">
        <h3 class="uf-asset-list-title display-3">
          <Show
            when={titleHref()}
            fallback={
              <>
                <span class="uf-asset-list-number">{number()}</span> <span data-cms-edit={editable("title")}>{props.title}</span>
              </>
            }
          >
            {(href) => (
              <a href={publicHref(href())} target={props.titleOpenInNewWindow ? "_blank" : undefined} rel={props.titleOpenInNewWindow ? "noopener" : undefined}>
                <span class="uf-asset-list-number">{number()}</span> <span data-cms-edit={editable("title")}>{props.title}</span>
                <span class="uf-asset-list-arrow" aria-hidden="true">
                  <Icon name="arrow-right-bold" class="uf-btn-icon" />
                </span>
              </a>
            )}
          </Show>
        </h3>
        <Show when={buttons().length > 0}>
          <div class="uf-asset-list-buttons">
            <For each={buttons()}>
              {(button) => (
                <Show when={button.variant === "Dropdown" && (button.options?.length ?? 0) > 0} fallback={<AssetLink option={button} class="uf-btn cta-text uf-asset-list-button" look="outline" />}>
                  <AssetMenu button={button} />
                </Show>
              )}
            </For>
          </div>
        </Show>
      </div>
      <Show when={still()}>
        <Show
          when={thumbnailHref()}
          fallback={
            <div class="uf-asset-list-thumb">
              <Image asset={still()} alt="" sizes="190px" />
            </div>
          }
        >
          {(href) => (
            <a class="uf-asset-list-thumb" href={publicHref(href())} aria-label={props.title?.trim() || "Watch"}>
              <Image asset={still()} alt="" sizes="190px" />
              <Show when={props.showWatchButton !== false}>
                <span class="uf-asset-list-watch cta-text" aria-hidden="true">
                  {props.watchButtonLabel?.trim() || "Watch"}
                  <Icon name="arrow-up-right-full" class="uf-btn-icon" />
                </span>
              </Show>
            </a>
          )}
        </Show>
      </Show>
    </div>
  );
}

/**
 * A file's menu, as live's popover: a pill that opens its options under it. The list is a popover anchored to the
 * pill, so the row of pills can scroll sideways without clipping it, and a press outside or Escape closes it.
 */
function AssetMenu(props: { button: AssetButton }) {
  const list = createUniqueId();
  const anchor = `--${list}`;
  return (
    <div class="uf-asset-menu" style={{ "--uf-asset-anchor": anchor }}>
      <button type="button" class="uf-btn cta-text uf-asset-list-button" data-look="outline" data-size="small" popovertarget={list}>
        {props.button.label}
        <Icon name="arrow-down-16" class="uf-btn-icon" />
      </button>
      <ul id={list} popover="auto" class="uf-asset-menu-list">
        <For each={props.button.options}>
          {(option) => (
            <li>
              <AssetLink option={option} class="uf-asset-menu-item body-md" />
            </li>
          )}
        </For>
      </ul>
    </div>
  );
}
