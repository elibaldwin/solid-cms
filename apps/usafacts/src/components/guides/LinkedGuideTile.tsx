import { Image } from "@cms/solid/image";
import { Show } from "solid-js";
import { assetOf } from "../article/asset";
import { scaleOf } from "../article/theme";

interface ThemeColor {
  "500"?: unknown;
}
interface Guide {
  title?: string;
  description?: string;
  path?: string;
  cardImage?: unknown;
  thumbnail?: unknown;
  highlightColorRefs?: ThemeColor[];
  answerBlocks?: number;
}

const isGuide = (value: unknown): value is Guide => typeof value === "object" && value !== null && typeof (value as Guide).path === "string";
const firstWord = (name: unknown) => (typeof name === "string" ? name.trim().split(/\s+/)[0] : undefined);

/**
 * A tile that links to a guide (REL-3), read through its reference: the guide's image, title and description, its
 * count of answers, and the categories the tile names, in the tile's color or the guide's. A tile whose guide can't
 * be read draws nothing, as on the live site.
 */
export default function LinkedGuideTile(props: {
  size?: string;
  variant?: string;
  guideUrl?: unknown;
  guide?: unknown;
  color?: ThemeColor;
  primaryCategory?: { name?: unknown };
  secondaryCategory?: { name?: unknown };
  id?: string;
  class?: string;
}) {
  const guide = () => (isGuide(props.guideUrl) ? props.guideUrl : isGuide(props.guide) ? props.guide : undefined);
  const scale = () => scaleOf(props.color?.["500"]) ?? scaleOf(guide()?.highlightColorRefs?.[0]?.["500"]) ?? "grey";
  const size = () => (props.size === "2/3" ? "double" : props.size === "3/3" ? "full" : "single");
  const image = () => assetOf(guide()?.cardImage) ?? assetOf(guide()?.thumbnail);
  const eyebrow = () => [firstWord(props.primaryCategory?.name), firstWord(props.secondaryCategory?.name)].filter(Boolean).join(" · ");
  return (
    <Show when={guide()}>
      {(found) => (
        <a id={props.id} class={["uf-guide-tile", props.class]} href={found().path} data-size={size()} data-scale={scale()}>
          <span class="uf-guide-tile-media">
            <Show when={image()?.url}>
              <Image asset={image()} alt="" class="uf-guide-tile-image" sizes="(min-width: 48rem) 50rem, 100vw" />
            </Show>
            <Show when={found().answerBlocks}>
              {(count) => (
                <span class="uf-guide-tile-count">
                  {count()} {count() === 1 ? "article" : "articles"}
                </span>
              )}
            </Show>
          </span>
          <span class="uf-guide-tile-content">
            <span class="uf-guide-tile-text">
              <Show when={eyebrow()}>
                <span class="uf-guide-tile-eyebrow">{eyebrow()}</span>
              </Show>
              <span class="uf-guide-tile-title">{found().title}</span>
              <Show when={found().description}>
                <span class="uf-guide-tile-description">{found().description}</span>
              </Show>
            </span>
            <span class="uf-guide-tile-arrow" aria-hidden="true">
              <svg viewBox="0 0 16 16">
                <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
          </span>
        </a>
      )}
    </Show>
  );
}
