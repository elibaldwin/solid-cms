import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";
import AnalyticsVideo from "../video/AnalyticsVideo";
import { publicHref } from "../../../shared/links";
import { BreadcrumbLd } from "../../../head/ld";
import { Icon } from "../../../icons/Icon";
import { LayoutGrid } from "../../layout/layout-grid/LayoutGrid";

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
  videoDuration?: string;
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
  /** Drawn by a page from its own fields, whose trail is written as structured data too (LD-3). */
  pageTrail?: boolean;
  id?: string;
  class?: string;
}) {
  const crumbs = () => (props.breadcrumbPages ?? []).filter((crumb): crumb is Required<Crumb> => Boolean(crumb.title?.trim() && crumb.url?.trim()));
  const current = () => props.currentPage?.trim();
  const people = () => (props.byline ?? []).filter((person) => person.text?.trim()).slice(0, 2);
  const anchor = () => props.jumpLinkAnchorId?.trim();
  return (
    <LayoutGrid as="section" id={props.id} class={["uf-vbanner", props.class]}>
      <div class="uf-vbanner-info">
        <Show when={crumbs().length > 0 || current() || props.episodeNumber?.trim()}>
          <div class="uf-vbanner-trail">
            <Show when={crumbs().length > 0 || current()}>
              <nav class="uf-breadcrumb" aria-label="Breadcrumb" data-separator="dot">
                <ol>
                  <For each={crumbs()}>
                    {(crumb, index) => (
                      <li class="eyebrow">
                        <a href={publicHref(crumb.url)}>{crumb.title}</a>
                        <Show when={index() < crumbs().length - 1 || current()}>
                          <Icon name="dot" class="uf-crumb-mark" />
                        </Show>
                      </li>
                    )}
                  </For>
                  <Show when={current()}>
                    <li class="eyebrow" aria-current="page">
                      <Show when={props.currentPageUrl?.trim()} fallback={<span data-cms-edit={editable("currentPage")}>{current()}</span>}>
                        <a href={publicHref(props.currentPageUrl)} data-cms-edit={editable("currentPage")}>
                          {current()}
                        </a>
                      </Show>
                    </li>
                  </Show>
                </ol>
                <Show when={props.pageTrail}>
                  <BreadcrumbLd trail={crumbs()} current={current() ? { title: current()!, url: props.currentPageUrl?.trim() || undefined } : undefined} />
                </Show>
              </nav>
            </Show>
            <Show when={props.episodeNumber?.trim()}>
              <span class="uf-vbanner-episode eyebrow-sm" data-cms-edit={editable("episodeNumber")}>
                {props.episodeNumber}
              </span>
            </Show>
          </div>
        </Show>
        <div class="uf-vbanner-heading">
          <h1 class="uf-vbanner-title display-1" data-cms-edit={editable("title")}>
            {props.title}
          </h1>
          <div class="uf-vbanner-meta">
            <Show when={people().length > 0}>
              <p class="uf-vbanner-byline eyebrow">
                <For each={people()}>
                  {(person, index) => (
                    <>
                      <Show when={index() > 0}>
                        <Icon name="close-14" class="uf-vbanner-times" />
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
              <p class="uf-vbanner-description body-lg" data-cms-edit={editable("description")}>
                {props.description}
              </p>
            </Show>
          </div>
        </div>
        <Show when={anchor()}>
          <a class="uf-vbanner-jump cta-text" href={`#${encodeURIComponent(anchor()!)}`}>
            <span data-cms-edit={editable("jumpLinkText")}>{props.jumpLinkText?.trim() || "Jump to class materials"}</span>
            <Icon name="arrow-down-full" />
          </a>
        </Show>
      </div>
      <Show when={props.videoUrl?.trim()}>
        <div class="uf-vbanner-video">
          <AnalyticsVideo url={props.videoUrl} title={props.videoTitle?.trim() || props.title} thumbnail={props.videoThumbnail} duration={props.videoDuration} isLightboxHidden />
        </div>
      </Show>
    </LayoutGrid>
  );
}
