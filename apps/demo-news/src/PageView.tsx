import { Image, type ImageAsset } from "@cms/solid/image";
import { editable } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import { formatDay, formatTime, type Teaser as Story } from "./components/story";
import Teaser from "./components/Teaser";

interface Byline {
  title: string;
  path: string;
  role?: string;
  bio?: string;
  photo?: ImageAsset;
}
interface Article {
  title: string;
  dek?: string;
  section?: { title: string; path: string };
  authors?: Byline[];
  publishedAt: string;
  updateNote?: string;
  hero?: ImageAsset;
  heroCaption?: string;
  body: RichTextValue;
  tags?: { title: string; path: string }[];
  related?: Story[];
}

/**
 * The body of a page: what its type shows from its own fields, around its blocks.
 * Production and the editor preview both render pages through this component.
 */
export default function PageView(props: { type: string; fields: Record<string, unknown>; children: JSX.Element }) {
  const field = <T,>(name: string) => props.fields[name] as T | undefined;
  return (
    <Switch fallback={<>{props.children}</>}>
      <Match when={props.type === "article"}>
        <ArticleView article={props.fields as unknown as Article}>{props.children}</ArticleView>
      </Match>
      <Match when={props.type === "homepage"}>
        <h1 class="ledger-hidden">{field<string>("title")}</h1>
        {props.children}
      </Match>
      <Match when={props.type === "author"}>
        <header class="ledger-page-head ledger-author-head">
          <Show when={field<ImageAsset>("photo")}>{(photo) => <Image class="ledger-portrait" asset={photo()} ratio="1:1" sizes="8rem" />}</Show>
          <div>
            <h1 data-cms-edit={editable("title")}>{field<string>("title")}</h1>
            <Show when={field<string>("role")}>{(role) => <p class="ledger-kicker" data-cms-edit={editable("role")}>{role()}</p>}</Show>
            <Show when={field<string>("bio")}>{(bio) => <p class="ledger-lead-dek" data-cms-edit={editable("bio")}>{bio()}</p>}</Show>
          </div>
        </header>
        {props.children}
      </Match>
      <Match when={props.type === "tag"}>
        <header class="ledger-page-head">
          <p class="ledger-kicker">Topic</p>
          <h1 data-cms-edit={editable("title")}>{field<string>("title")}</h1>
          <Show when={field<string>("description")}>{(description) => <p class="ledger-lead-dek" data-cms-edit={editable("description")}>{description()}</p>}</Show>
        </header>
        {props.children}
      </Match>
      <Match when={props.type === "section"}>
        <header class="ledger-page-head">
          <h1 data-cms-edit={editable("title")}>{field<string>("title")}</h1>
          <Show when={field<string>("description")}>{(description) => <p class="ledger-lead-dek" data-cms-edit={editable("description")}>{description()}</p>}</Show>
        </header>
        {props.children}
      </Match>
      <Match when={props.type === "landing"}>
        <div class="ledger-page">
          <header class="ledger-page-head">
            <h1 data-cms-edit={editable("title")}>{field<string>("title")}</h1>
          </header>
          {props.children}
        </div>
      </Match>
    </Switch>
  );
}

function ArticleView(props: { article: Article; children: JSX.Element }) {
  return (
    <article class="ledger-article">
      <header class="ledger-article-head">
        <Show when={props.article.section}>
          {(section) => (
            <a class="ledger-kicker" href={section().path} data-cms-edit={editable("section")}>
              {section().title}
            </a>
          )}
        </Show>
        <h1 data-cms-edit={editable("title")}>{props.article.title}</h1>
        <Show when={props.article.dek}>{(dek) => <p class="ledger-lead-dek" data-cms-edit={editable("dek")}>{dek()}</p>}</Show>
        <p class="ledger-byline">
          <Show when={(props.article.authors?.length ?? 0) > 0}>
            By{" "}
            <span data-cms-edit={editable("authors")}>
              <For each={props.article.authors}>
                {(author, index) => (
                  <>
                    {index() > 0 ? (index() === (props.article.authors?.length ?? 0) - 1 ? " and " : ", ") : ""}
                    <a href={author.path}>{author.title}</a>
                  </>
                )}
              </For>
            </span>
            {" · "}
          </Show>
          <time datetime={props.article.publishedAt} data-cms-edit={editable("publishedAt")}>
            {`${formatDay(props.article.publishedAt)}, ${formatTime(props.article.publishedAt)}`}
          </time>
        </p>
        <Show when={props.article.updateNote}>{(note) => <p class="ledger-update" data-cms-edit={editable("updateNote")}>{note()}</p>}</Show>
      </header>
      <Show when={props.article.hero}>
        {(hero) => (
          <figure class="ledger-hero" data-cms-edit={editable("hero")}>
            <Image asset={hero()} ratio="3:2" sizes="(min-width: 1100px) 52rem, 100vw" loading="eager" />
            <Show when={props.article.heroCaption}>{(caption) => <figcaption data-cms-edit={editable("heroCaption")}>{caption()}</figcaption>}</Show>
          </figure>
        )}
      </Show>
      <div class="ledger-body" data-cms-edit={editable("body")}>
        <RichText doc={props.article.body} sizes="(min-width: 768px) 42rem, 100vw" />
      </div>
      <Show when={(props.article.tags?.length ?? 0) > 0}>
        <ul class="ledger-tags" aria-label="Topics" data-cms-edit={editable("tags")}>
          <For each={props.article.tags}>{(tag) => <li><a href={tag.path}>{tag.title}</a></li>}</For>
        </ul>
      </Show>
      <div class="ledger-article-blocks">{props.children}</div>
      <For each={props.article.authors}>
        {(author) => (
          <aside class="ledger-bio" aria-label={`About ${author.title}`}>
            <Show when={author.photo}>{(photo) => <Image class="ledger-portrait" asset={photo()} ratio="1:1" sizes="5rem" />}</Show>
            <div>
              <p>
                <a href={author.path}>{author.title}</a>
                <Show when={author.role}>{(role) => <span class="ledger-muted">{` · ${role()}`}</span>}</Show>
              </p>
              <Show when={author.bio}>{(bio) => <p>{bio()}</p>}</Show>
            </div>
          </aside>
        )}
      </For>
      <Show when={(props.article.related?.length ?? 0) > 0}>
        <section class="ledger-related" aria-labelledby="ledger-related-heading" data-cms-edit={editable("related")}>
          <h2 class="ledger-list-heading" id="ledger-related-heading">Related stories</h2>
          <ol class="ledger-stories" data-look="cards">
            <For each={props.article.related}>{(story) => <li><Teaser story={story} photo /></li>}</For>
          </ol>
        </section>
      </Show>
    </article>
  );
}
