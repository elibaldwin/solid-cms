import type { PageResult } from "@cms/core/server";
import { PublishedBlocks } from "@cms/solid";
import { For, Match, Show, Switch, lazy } from "solid-js";
import config from "../cms.config";
import type { SiteGlobals } from "./server/pages";

const RichText = lazy(() => import("./components/RichText"));

interface Post {
  title: string;
  body: Parameters<typeof RichText>[0]["body"];
  tags?: string[];
  author?: { name: string };
}
interface Product {
  name: string;
  price: number;
  description?: string;
  category?: { name: string };
  related?: { name: string; slug: string }[];
}

/** The site layout around a published page. Rendered on the server only. */
export default function App(props: { result: PageResult<SiteGlobals> }) {
  const page = () => props.result.page;
  return (
    <>
      <header>
        <a href="/">{props.result.globals.settings?.siteName}</a>
        <nav>
          <a href="/about">About</a> <a href="/shop">Shop</a> <a href="/tabs">Tabs</a> <a href="/blog/hello">Blog</a>
        </nav>
      </header>
      <main>
        <Show when={page()} fallback={<p>Page not found.</p>}>
          {(found) => (
            <>
              <Switch>
                <Match when={found().type === "blogPage" && (found().fields.post as Post)}>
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
                <Match when={found().type === "productPage" && (found().fields.product as Product)}>
                  {(product) => (
                    <article>
                      <h1>{product().name}</h1>
                      <p>
                        {product().category?.name} · ${product().price.toFixed(2)}
                      </p>
                      <p>{product().description}</p>
                    </article>
                  )}
                </Match>
              </Switch>
              <PublishedBlocks config={config} blocks={found().blocks} />
            </>
          )}
        </Show>
      </main>
      <footer>{props.result.globals.settings?.footerText}</footer>
    </>
  );
}
