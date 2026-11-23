import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";
import AnalyticsVideo from "./AnalyticsVideo";
import { publicHref } from "../../links";

interface Crumb {
  title?: string;
  url?: string;
}

interface Person {
  avatar?: ImageAsset;
  text?: string;
}

/**
 * A video page's banner (HOME-1), on grey: the trail with the episode beside it, the title, up to two bylines, the
 * description and a link down to a section of the page, with the video beside them from lg up and under them below.
 * The video is the host's player once the reader presses play (QUIET-1, QUIET-3), which is what makes this an island.
 */
export default function VideoBanner(props: {
  videoUrl?: string;
  videoThumbnail?: ImageAsset;
  videoTitle?: string;
  title?: string;
  description?: string;
  currentPage?: string;
  currentPageUrl?: string;
  breadcrumbPages?: Crumb[];
  episodeNumber?: string;
  byline?: Person[];
  jumpLinkText?: string;
  jumpLinkAnchorId?: string;
  id?: string;
  class?: string;
}) {
  const crumbs = () => (props.breadcrumbPages ?? []).filter((crumb): crumb is Required<Crumb> => Boolean(crumb.title?.trim() && crumb.url?.trim()));
  const current = () => props.currentPage?.trim();
  const people = () => (props.byline ?? []).filter((person) => person.text?.trim()).slice(0, 2);
  const anchor = () => props.jumpLinkAnchorId?.trim();
  return (
    <section id={props.id} class={["uf-vbanner uf-layout", props.class]}>
      <div class="uf-layout-grid">
        <div class="uf-vbanner-info">
          <Show when={crumbs().length > 0 || current() || props.episodeNumber?.trim()}>
            <div class="uf-vbanner-trail">
              <Show when={crumbs().length > 0 || current()}>
                <nav class="uf-breadcrumb" aria-label="Breadcrumb" data-separator="dot">
                  <ol>
                    <For each={crumbs()}>
                      {(crumb) => (
                        <li>
                          <a href={publicHref(crumb.url)}>{crumb.title}</a>
                        </li>
                      )}
                    </For>
                    <Show when={current()}>
                      <li aria-current="page">
                        <Show when={props.currentPageUrl?.trim()} fallback={<span data-cms-edit={editable("currentPage")}>{current()}</span>}>
                          <a href={publicHref(props.currentPageUrl)} data-cms-edit={editable("currentPage")}>
                            {current()}
                          </a>
                        </Show>
                      </li>
                    </Show>
                  </ol>
                </nav>
              </Show>
              <Show when={props.episodeNumber?.trim()}>
                <span class="uf-vbanner-episode" data-cms-edit={editable("episodeNumber")}>
                  {props.episodeNumber}
                </span>
              </Show>
            </div>
          </Show>
          <div class="uf-vbanner-heading">
            <h1 class="uf-vbanner-title" data-cms-edit={editable("title")}>
              {props.title}
            </h1>
            <div class="uf-vbanner-meta">
              <Show when={people().length > 0}>
                <p class="uf-vbanner-byline">
                  <For each={people()}>
                    {(person, index) => (
                      <>
                        <Show when={index() > 0}>
                          <svg class="uf-vbanner-times" viewBox="0 0 14 14" aria-hidden="true">
                            <path d="M3 3l8 8M11 3l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                          </svg>
                        </Show>
                        <span class="uf-vbanner-person">
                          <Show when={person.avatar}>{(avatar) => <Image class="uf-vbanner-avatar" asset={avatar()} alt="" sizes="1.5rem" />}</Show>
                          <span data-cms-edit={editable(`byline.${index()}.text`)}>{person.text}</span>
                        </span>
                      </>
                    )}
                  </For>
                </p>
              </Show>
              <Show when={props.description?.trim()}>
                <p class="uf-vbanner-description" data-cms-edit={editable("description")}>
                  {props.description}
                </p>
              </Show>
            </div>
          </div>
          <Show when={anchor()}>
            <a class="uf-vbanner-jump" href={`#${encodeURIComponent(anchor()!)}`}>
              <span data-cms-edit={editable("jumpLinkText")}>{props.jumpLinkText?.trim() || "Jump to class materials"}</span>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 2v11M4 9l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </a>
          </Show>
        </div>
        <Show when={props.videoUrl?.trim()}>
          <div class="uf-vbanner-video">
            <AnalyticsVideo url={props.videoUrl} title={props.videoTitle?.trim() || props.title} thumbnail={props.videoThumbnail} isLightboxHidden />
          </div>
        </Show>
      </div>
    </section>
  );
}
