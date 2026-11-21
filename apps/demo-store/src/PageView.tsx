import { Image, type ImageAsset } from "@cms/solid/image";
import { editable } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import type { JSX } from "@solidjs/web";
import { For, Match, Show, Switch } from "solid-js";
import type { ProductTeaser } from "./components/product";
import ProductCard from "./components/ProductCard";

const day = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * The body of a page: what its type shows from its own fields, around its blocks.
 * Production and the editor preview both render pages through this component.
 */
export default function PageView(props: { type: string; fields: Record<string, unknown>; children: JSX.Element }) {
  const field = <T,>(name: string) => props.fields[name] as T | undefined;
  return (
    <Switch fallback={<>{props.children}</>}>
      <Match when={props.type === "product"}>
        <article class="fern-product">
          <div class="fern-product-top">{props.children}</div>
          <div class="fern-product-details">
            <Show when={field<RichTextValue>("description")}>
              {(description) => (
                <section class="fern-prose" aria-label="About it" data-cms-edit={editable("description")}>
                  <RichText doc={description()} sizes="40rem" />
                </section>
              )}
            </Show>
            <Show when={(field<unknown[]>("specs")?.length ?? 0) > 0}>
              <section aria-labelledby="fern-specs">
                <h2 id="fern-specs">Details</h2>
                <dl class="fern-specs">
                  <For each={field<{ label: string; value: string }[]>("specs")}>
                    {(spec, index) => (
                      <>
                        <dt data-cms-edit={editable(`specs.${index()}.label`)}>{spec.label}</dt>
                        <dd data-cms-edit={editable(`specs.${index()}.value`)}>{spec.value}</dd>
                      </>
                    )}
                  </For>
                </dl>
              </section>
            </Show>
          </div>
          <Show when={(field<ProductTeaser[]>("completeTheLook")?.length ?? 0) > 0}>
            <section class="fern-products" aria-labelledby="fern-look">
              <h2 id="fern-look">Complete the look</h2>
              <ul class="fern-grid">
                <For each={field<ProductTeaser[]>("completeTheLook")}>{(product) => <li><ProductCard product={product} /></li>}</For>
              </ul>
            </section>
          </Show>
        </article>
      </Match>
      <Match when={props.type === "collection"}>
        <header class="fern-page-head" data-photo={field<ImageAsset>("hero") ? "" : undefined}>
          <Show when={field<ImageAsset>("hero")}>{(hero) => <Image class="fern-page-photo" asset={hero()} sizes="100vw" loading="eager" />}</Show>
          <div class="fern-page-head-text">
            <h1 data-cms-edit={editable("title")}>{field<string>("title")}</h1>
            <Show when={field<string>("description")}>{(description) => <p data-cms-edit={editable("description")}>{description()}</p>}</Show>
          </div>
        </header>
        {props.children}
      </Match>
      <Match when={props.type === "story"}>
        <article class="fern-story">
          <header class="fern-story-head">
            <p class="fern-eyebrow">Journal</p>
            <h1 data-cms-edit={editable("title")}>{field<string>("title")}</h1>
            <Show when={field<string>("dek")}>{(dek) => <p class="fern-tagline" data-cms-edit={editable("dek")}>{dek()}</p>}</Show>
            <p class="fern-muted">
              <span data-cms-edit={editable("byline")}>{field<string>("byline")}</span> ·{" "}
              <time datetime={field<string>("date")} data-cms-edit={editable("date")}>
                {day.format(new Date(field<string>("date") ?? "2026-01-01"))}
              </time>
            </p>
          </header>
          <Show when={field<ImageAsset>("hero")}>{(hero) => <Image class="fern-story-photo" asset={hero()} ratio="16:9" sizes="(min-width: 1080px) 60rem, 100vw" loading="eager" />}</Show>
          <div class="fern-prose" data-cms-edit={editable("body")}>
            <RichText doc={field<RichTextValue>("body")!} sizes="40rem" />
          </div>
          <Show when={(field<unknown[]>("collections")?.length ?? 0) > 0}>
            <p class="fern-shop-the-story" data-cms-edit={editable("collections")}>
              Shop the story:{" "}
              <For each={field<{ title: string; path: string }[]>("collections")}>
                {(collection, index) => (
                  <>
                    {index() > 0 ? " · " : ""}
                    <a href={collection.path}>{collection.title}</a>
                  </>
                )}
              </For>
            </p>
          </Show>
          {props.children}
        </article>
      </Match>
    </Switch>
  );
}
