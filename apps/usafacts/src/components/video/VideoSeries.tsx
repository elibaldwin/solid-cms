import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import ArrowCarousel from "../layout/ArrowCarousel";
import { VideoStill } from "./frame";
import { publicHref } from "../../links";
import { LayoutGrid } from "../layout/LayoutGrid";

interface Video {
  title?: string;
  comingSoon?: boolean;
  url?: string;
  youtube?: string;
  duration?: string;
  image?: ImageAsset;
  episodeNumber?: number;
  releaseDate?: string;
  comingSoonBannerText?: string;
  comingSoonReleaseDate?: string;
}

const released = (value: string | undefined) => {
  const date = value ? new Date(value) : undefined;
  return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date) : undefined;
};

const Episode = (props: { number?: number }) => (
  <Show when={typeof props.number === "number"}>
    <span class="uf-video-card-episode eyebrow-sm">Episode {props.number}</span>
  </Show>
);

/**
 * A series of videos (HOME-1), each a card linking to its page on this site: in a carousel with its arrows and "See
 * all", or in a grid. A coming-soon card isn't a link. A card shows its own thumbnail, else its YouTube video's.
 */
export default function VideoSeries(props: {
  headline?: string;
  authorName?: string;
  authorAvatar?: ImageAsset;
  layout?: string;
  arrowsAtTop?: boolean;
  background?: string;
  metadataType?: string;
  videos?: Video[];
  seeAllUrl?: string;
  seeAllText?: string;
  bottomPadding?: boolean;
  /** In an article's column, as VideoSeriesArticle: no page grid or padding of its own, the grey band padded inside it. */
  inline?: boolean;
  id?: string;
  class?: string;
}) {
  const videos = () => (props.videos ?? []).filter((video) => video.title && (video.comingSoon || video.url?.trim()));
  const top = () => props.layout !== "grid" && Boolean(props.arrowsAtTop);
  const head = (): JSX.Element => (
    <Show when={props.headline?.trim() || props.authorName?.trim()}>
      <div class="uf-video-series-head">
        <Show when={props.headline?.trim()}>
          <h2 class="uf-video-series-title display-3" data-cms-edit={editable("headline")}>
            {props.headline}
          </h2>
        </Show>
        <Show when={props.authorName?.trim()}>
          <span class="uf-video-series-author eyebrow">
            <Image class="uf-video-series-avatar" asset={props.authorAvatar} alt="" sizes="1.5rem" />
            <span data-cms-edit={editable("authorName")}>{props.authorName}</span>
          </span>
        </Show>
      </div>
    </Show>
  );
  const cards = () => (
    <For each={videos()}>
      {(video) => (
        <Show
          when={!video.comingSoon}
          fallback={
            <div class="uf-video-card" data-soon="">
              <span class="uf-video-card-still">
                <VideoStill image={video.image} video={video.youtube} dim />
                <span class="uf-video-card-banner eyebrow">{video.comingSoonBannerText?.trim() || "COMING SOON"}</span>
              </span>
              <span class="uf-video-card-text">
                <span class="uf-video-card-title display-4">{video.title}</span>
                <span class="uf-video-card-meta">
                  <Episode number={video.episodeNumber} />
                  <Show when={video.comingSoonReleaseDate?.trim()}>
                    <span class="uf-video-card-date body-sm">{video.comingSoonReleaseDate}</span>
                  </Show>
                </span>
              </span>
            </div>
          }
        >
          <a class="uf-video-card" href={publicHref(video.url)}>
            <span class="uf-video-card-still">
              <VideoStill image={video.image} video={video.youtube} duration={video.duration} />
            </span>
            <span class="uf-video-card-text">
              <span class="uf-video-card-title display-4">{video.title}</span>
              <Show when={props.metadataType === "releaseDate"} fallback={<Episode number={video.episodeNumber} />}>
                <Show when={released(video.releaseDate)}>{(date) => <span class="uf-video-card-date body-sm">{date()}</span>}</Show>
              </Show>
            </span>
          </a>
        </Show>
      )}
    </For>
  );
  const content = (): JSX.Element => (
        <div class={["uf-video-series-inner", props.class]} data-fid-box="">
          <Show when={!top()}>{head()}</Show>
          <Show
            when={props.layout === "grid"}
            fallback={
              <ArrowCarousel
                class="uf-video-series-carousel"
                buttonLocation={top() ? "top" : "bottom"}
                heading={top() ? head() : undefined}
                gapless
                arrowColor="Black"
                arrowSize="Small"
                arrowFill={false}
                carouselTitle={props.headline?.trim() || "Videos"}
                ctaButton1={props.seeAllUrl?.trim() ? { title: props.seeAllText?.trim() || "See all videos", url: props.seeAllUrl, size: "Small", color: "Black", iconPosition: "Right", iconName: "arrow-right-full" } : undefined}
              >
                {cards()}
              </ArrowCarousel>
            }
          >
            <div class="uf-video-series-grid">{cards()}</div>
          </Show>
        </div>
  );
  return (
    <Show
      when={!props.inline}
      fallback={
        <div id={props.id} class={["uf-video-series", props.class]} data-inline="" data-background={props.background === "gray" ? "grey" : undefined}>
          {content()}
        </div>
      }
    >
      <LayoutGrid as="section" id={props.id} class="uf-video-series" data-background={props.background === "gray" ? "grey" : undefined} data-padded={props.bottomPadding === false ? undefined : ""}>
        {content()}
      </LayoutGrid>
    </Show>
  );
}
