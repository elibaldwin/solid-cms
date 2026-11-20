import { Image as Picture, type ImageAsset } from "@cms/solid/image";

export default function Image(props: { image: ImageAsset; ratio?: string; class?: string; id?: string }) {
  return <Picture id={props.id} class={props.class} asset={props.image} ratio={props.ratio && props.ratio !== "original" ? props.ratio : undefined} sizes="(min-width: 60rem) 60rem, 100vw" />;
}
