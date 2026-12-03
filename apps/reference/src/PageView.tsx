import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import RichText from "./components/RichText";
import IslandLab from "./IslandLab";

interface Post {
  title: string;
  body: Parameters<typeof RichText>[0]["body"];
  tags?: string[];
  author?: { name: string };
}
interface Listed {
  title: string;
  slug: string;
  publishedOn?: string;
  author?: { name: string };
}
interface List<T> {
  items: T[];
}
interface Product {
  name: string;
  price: number;
  description?: string;
  category?: { name: string };
}

/**
 * The body of a page: what its type shows from its own fields, then its blocks.
 * Production and the editor preview both render pages through this component.
 */
export default function PageView(props: { type: string; fields: Record<string, unknown>; queries?: Record<string, unknown>; children: JSX.Element }) {
  const posts = () => (props.queries?.posts as List<Listed> | undefined)?.items ?? [];
  const listings = () => (props.queries?.listings as List<{ title: string; path: string }> | undefined)?.items ?? [];
  const list = () => (
    <ul class="post-list">
      <For each={posts()}>
        {(post) => (
          <li>
            <a href={`/blog/${post.slug}`}>{post.title}</a> {post.publishedOn}
          </li>
        )}
      </For>
    </ul>
  );
  return (
    <>
      <Switch>
        <Match when={props.type === "blogPage" && (props.fields.post as Post | null)}>
          {(post) => (
            <article>
              <h1>{post().title}</h1>
              <p>
                By {post().author?.name} · <For each={post().tags}>{(tag) => <span>#{tag} </span>}</For>
              </p>
              <RichText body={post().body} />
            </article>
          )}
        </Match>
        <Match when={props.type === "productPage" && (props.fields.product as Product | null)}>
          {(product) => (
            <article>
              <h1>{product().name}</h1>
              <p>
                {product().category?.name} · ${product().price.toFixed(2)}
              </p>
              <p>{product().description}</p>
              <Show when={listings().length > 1}>
                <nav aria-label="Listings of this product">
                  <ul>
                    <For each={listings()}>{(listing) => <li><a href={listing.path}>{listing.title}</a></li>}</For>
                  </ul>
                </nav>
              </Show>
            </article>
          )}
        </Match>
        <Match when={props.type === "archive"}>
          <section>
            <h1>Archive</h1>
            {list()}
          </section>
        </Match>
        <Match when={props.type === "islandLab"}>
          <IslandLab />
        </Match>
        <Match when={props.type === "noticeBoard"}>
          <section>
            <h1>Notices</h1>
            <ul class="notice-list">
              <For each={(props.queries?.notices as List<{ title: string }> | undefined)?.items ?? []}>{(notice) => <li>{notice.title}</li>}</For>
            </ul>
          </section>
        </Match>
        <Match when={props.type === "authorPage" && (props.queries?.author as List<{ name: string; bio?: string }> | undefined)?.items[0]}>
          {(found) => (
            <section>
              <h1>{found().name}</h1>
              <p>{found().bio}</p>
              {list()}
            </section>
          )}
        </Match>
      </Switch>
      {props.children}
    </>
  );
}
