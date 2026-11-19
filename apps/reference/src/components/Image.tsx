export default function Image(props: { image: { url: string; width?: number; height?: number; alt?: string }; class?: string }) {
  return <img class={props.class} src={props.image.url} width={props.image.width} height={props.image.height} alt={props.image.alt ?? ""} />;
}
