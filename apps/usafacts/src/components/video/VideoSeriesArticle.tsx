import { editable } from "@cms/solid/edit";
import { Image } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { assetOf } from "../article/asset";
import { youtubeThumbnail } from "./player";
import { publicHref } from "../../links";

interface Video {
  title?: string;
  comingSoon?: boolean;
  url?: string;
  youtube?: string;
  duration?: string;
  image?: unknown;
  episodeNumber?: number;
  releaseDate?: string;
  comingSoonBannerText?: string;
  comingSoonReleaseDate?: string;
}

const released = (date: string | undefined) => {
  const at = date ? new Date(date) : undefined;
  return at && !Number.isNaN(at.getTime()) ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(at) : undefined;
};

/**
 * A series of videos as cards, each a link to its page: a row that scrolls sideways, or a grid. A card shows the image
 * uploaded for it, else its YouTube video's thumbnail. The carousel's arrows are left out.
 */
export default function VideoSeriesArticle(props: {
  headline?: string;
  authorName?: string;
  authorAvatar?: unknown;
  layout?: string;
  background?: string;
  metadataType?: string;
  videos?: Video[];
  seeAllUrl?: string;
  seeAllText?: string;
  id?: string;
  class?: string;
}) {
  const meta = (video: Video) => {
    const episode = video.episodeNumber ? `Episode ${video.episodeNumber}` : undefined;
    if (video.comingSoon) return video.comingSoonReleaseDate || episode;
    return props.metadataType === "releaseDate" ? released(video.releaseDate) : episode;
  };
  const card = (video: Video, index: number) => (
    <>
      <span class="uf-series-thumb">
        <Show when={assetOf(video.image)} fallback={<Show when={youtubeThumbnail(video.youtube)}>{(src) => <img class="uf-series-image" src={src()} alt="" loading="lazy" decoding="async" />}</Show>}>
          <Image asset={assetOf(video.image)} alt="" class="uf-series-image" ratio="16:9" sizes="20rem" />
        </Show>
        <Show when={video.comingSoon}>
          <span class="uf-series-soon">{video.comingSoonBannerText || "Coming soon"}</span>
        </Show>
        <Show when={!video.comingSoon && video.duration}>
          <span class="uf-series-duration">{video.duration}</span>
        </Show>
      </span>
      <span class="uf-series-title" data-cms-edit={editable(`videos.${index}.title`)}>
        {video.title}
      </span>
      <Show when={meta(video)}>
        <span class="uf-series-meta">{meta(video)}</span>
      </Show>
    </>
  );
  return (
    <section id={props.id} class={["uf-series", props.class]} data-layout={props.layout === "grid" ? "grid" : "carousel"} data-background={props.background === "gray" ? "gray" : undefined} aria-label={props.headline || "Videos"}>
      <Show when={props.headline}>
        <h2 class="uf-series-headline" data-cms-edit={editable("headline")}>
          {props.headline}
        </h2>
      </Show>
      <Show when={props.authorName}>
        <p class="uf-series-author">
          <Show when={assetOf(props.authorAvatar)}>
            <Image asset={assetOf(props.authorAvatar)} alt="" class="uf-series-avatar" ratio="1:1" sizes="2.25rem" />
          </Show>
          <span data-cms-edit={editable("authorName")}>{props.authorName}</span>
        </p>
      </Show>
      <ul class="uf-series-list">
        <For each={props.videos ?? []}>
          {(video, index) => (
            <li>
              <Show when={!video.comingSoon && video.url} fallback={<div class="uf-series-card">{card(video, index())}</div>}>
                <a class="uf-series-card" href={publicHref(video.url)}>
                  {card(video, index())}
                </a>
              </Show>
            </li>
          )}
        </For>
      </ul>
      <Show when={props.seeAllUrl}>
        <a class="uf-btn uf-btn-cta" data-look="outline-black" href={publicHref(props.seeAllUrl)}>
          {props.seeAllText || "See all videos"}
        </a>
      </Show>
    </section>
  );
}
