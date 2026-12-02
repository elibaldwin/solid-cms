import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";

interface Post {
  id: string;
  title: string;
  slug: string;
  publishedOn?: string;
  author?: { name: string };
  body?: { content?: { content?: { text?: string }[] }[] };
}

const excerpt = (post: Post) => (post.body?.content?.[0]?.content ?? []).map((node) => node.text ?? "").join("");

export default function LatestPosts(props: { heading?: string; posts: { items: Post[]; page: number; pages: number }; excerpts?: boolean; class?: string; id?: string }) {
  return (
    <section id={props.id} class={props.class}>
      <Show when={props.heading}>
        <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      <Show when={props.posts.items.length > 0} fallback={<p>No posts yet.</p>}>
        <ul>
          <For each={props.posts.items}>
            {(post) => (
              <li>
                <a href={`/blog/${post.slug}`}>{post.title}</a>
                <Show when={post.author}>{(author) => <span>{` by ${author().name}`}</span>}</Show>
                <Show when={post.publishedOn}>{(date) => <time datetime={date()}>{` ${date()}`}</time>}</Show>
                <Show when={props.excerpts && excerpt(post)}>{(text) => <p>{text()}</p>}</Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <Show when={props.posts.pages > 1}>
        <nav aria-label="More posts">
          <Show when={props.posts.page > 1}>
            <a rel="prev" href={`?page=${props.posts.page - 1}`}>
              Newer
            </a>
          </Show>
          <span>{` Page ${props.posts.page} of ${props.posts.pages} `}</span>
          <Show when={props.posts.page < props.posts.pages}>
            <a rel="next" href={`?page=${props.posts.page + 1}`}>
              Older
            </a>
          </Show>
        </nav>
      </Show>
    </section>
  );
}
