import { Show } from "solid-js";

interface Picture {
  url: string;
  alt?: string;
  width?: number;
  height?: number;
}

export default function Spotlight(props: { title: string; theme?: string; icon?: Picture; link?: string; shelf?: { slug?: string; category?: { name: string } }; class?: string; id?: string }) {
  return (
    <aside id={props.id} class={props.class} data-theme={props.theme}>
      <Show when={props.icon}>{(icon) => <img src={icon().url} alt={icon().alt ?? ""} width={icon().width ?? 48} height={icon().height ?? 48} />}</Show>
      <Show when={props.link} fallback={<h3>{props.title}</h3>}>
        {(link) => (
          <h3>
            <a href={link()}>{props.title}</a>
          </h3>
        )}
      </Show>
      <Show when={props.shelf?.category}>{(category) => <p>On the {category().name} shelf</p>}</Show>
    </aside>
  );
}
