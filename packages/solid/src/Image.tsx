import { imageSource, type ImageFormat } from "@cms/core/image";
import type { JSX } from "@solidjs/web";
import { Show, createMemo } from "solid-js";

/** An asset as a component receives it from an asset field. */
export interface ImageAsset {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
  mime?: string;
  focalX?: number;
  focalY?: number;
  storageKey?: string;
}

/**
 * An `<img>` for an asset. An uploaded image gets a `srcset` of resized copies, cropped around its focal point when
 * a `ratio` is given. Width and height are always set, so the page doesn't move when the image arrives.
 * It renders nothing without an asset.
 */
export function Image(props: {
  asset: ImageAsset | undefined;
  /** Crop to this shape: "16:9", "1:1". One of the shapes the media route allows. */
  ratio?: string;
  /** How wide the image is shown, as the `sizes` attribute has it. The whole viewport unless said. */
  sizes?: string;
  /** Replaces the asset's own alt text. Pass "" for a decorative image. */
  alt?: string;
  id?: string;
  class?: string;
  loading?: "lazy" | "eager";
  format?: ImageFormat;
}): JSX.Element {
  const source = createMemo(() => (props.asset ? imageSource(props.asset, { ratio: props.ratio, format: props.format }) : undefined));
  // An image that can't be resized is cropped by the browser instead, around the same point.
  const fitted = () => {
    const asset = props.asset;
    if (!props.ratio || !asset || source()?.srcset) return undefined;
    return {
      "aspect-ratio": props.ratio.replace(":", " / "),
      "object-fit": "cover" as const,
      "object-position": `${Math.round((asset.focalX ?? 0.5) * 100)}% ${Math.round((asset.focalY ?? 0.5) * 100)}%`,
    };
  };
  return (
    <Show when={source()}>
      {(image) => (
        <img
          id={props.id}
          class={props.class}
          src={image().src}
          srcset={image().srcset}
          sizes={image().srcset ? (props.sizes ?? "100vw") : undefined}
          width={image().width}
          height={image().height}
          alt={props.alt ?? props.asset?.alt ?? ""}
          loading={props.loading ?? "lazy"}
          // An image the first screen shows is painted with it, so a page loaded again doesn't blink without it (SITE-5).
          decoding={props.loading === "eager" ? "sync" : "async"}
          style={fitted()}
        />
      )}
    </Show>
  );
}
