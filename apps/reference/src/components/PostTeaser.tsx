import { For, Show } from "solid-js";

export default function PostTeaser(props: { post?: { title: string; slug: string }; tags?: string[]; class?: string; id?: string }) {
  return (
    <article id={props.id} class={props.class}>
      <Show when={props.post}>{(post) => <h3>{post().title}</h3>}</Show>
      <Show when={props.tags?.length}>
        <ul>
          <For each={props.tags}>{(tag) => <li>{tag}</li>}</For>
        </ul>
      </Show>
    </article>
  );
}
