import type { RichTextValue } from "@cms/solid/richtext";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import PageSources from "../shared/PageSources";
import RelatedCards, { relatedCards } from "../../blocks/navigation/related-pages/RelatedCards";
import { assetOf } from "../../shared/asset";
import { ArticleContext } from "./context";
import PageBanner, { type Crumb } from "./PageBanner";
import PublishedDate from "./PublishedDate";
import VizBanner, { type VizBannerFields } from "./VizBanner";
import { part } from "../../measuring/fidelity";
import { GridItem } from "../../blocks/layout/grid-item/GridItem";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

interface Category {
  name?: string;
  url?: string;
}

/** The live site keeps this category out of every trail. */
const INTERNAL = "_internal_use_only_";

const RELATED_TITLES: Readonly<Record<string, string>> = {
  "analyst-notes-page": "Get more Analyst Notes",
  "viz-lab-page": "Keep exploring visualizations",
};

/**
 * An article (SHELL-4), in each of its formats: the page banner in its theme, or for the viz lab its own banner with
 * the hero chart; the date and byline beside the body from lg up; the blocks in the body column; the related pages
 * after them; and the article's own sources under the page. Brand content takes its own banner whatever the theme.
 */
export default function ArticleShell(props: { fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>>; children: JSX.Element }) {
  const text = (name: string) => (typeof props.fields[name] === "string" ? (props.fields[name] as string) : undefined);
  const format = () => {
    const stored = text("contentFormat") ?? "article-page";
    return stored === "ask-an-analyst-page" ? "analyst-notes-page" : stored;
  };
  const banner = () => props.fields.pageBanner as { pageBannerIcon?: unknown; pageBannerTheme?: string } | undefined;
  const trail = (): Crumb[] => {
    const first = (["category", "secondaryCategory", "tertiaryCategory"] as const)
      .map((name) => props.fields[name] as Category | undefined)
      .find((category) => category?.name && category.url && category.name !== INTERNAL);
    return first ? [{ title: first.name!, url: first.url! }] : [];
  };
  const related = () => relatedCards(props.queries?.related as { items?: readonly unknown[] } | undefined);
  const relatedTitle = () => RELATED_TITLES[format()] ?? "Keep exploring";
  const body = () => (
    <>
      {props.children}
      <Show when={related().length > 0}>
        <section class="uf-related uf-article-related" aria-label={relatedTitle()} {...part("related")}>
          <h2 class="uf-related-title display-2">{relatedTitle()}</h2>
          <RelatedCards cards={related()} />
        </section>
      </Show>
    </>
  );
  return (
    <ArticleContext
      value={{
        get theme() {
          return banner()?.pageBannerTheme;
        },
      }}
    >
      <article class="uf-article" data-format={format()} data-variant={text("variant") === "wide" ? "wide" : "standard"}>
        <Show
          when={format() === "viz-lab-page"}
          fallback={<PageBanner title={text("title") ?? ""} description={text("description")} theme={format() === "brand-content-page" ? "BRAND_CONTENT" : banner()?.pageBannerTheme} icon={assetOf(banner()?.pageBannerIcon)} trail={trail()} />}
        >
          <VizBanner title={text("title") ?? ""} description={text("description")} viz={props.fields.vizBanner as VizBannerFields | undefined} />
        </Show>
        <LayoutGrid class="uf-article-grid">
          <GridItem class="uf-article-aside" desktop={{ col: "1 / 3" }} {...part("date-rail")}>
            <PublishedDate
              published={props.fields.publishedTimestamp}
              updated={props.fields.updatedTimestamp}
              format={format()}
              byline={props.fields.byline as RichTextValue | undefined}
              author={props.fields.author as { name?: string; surname?: string } | undefined}
            />
          </GridItem>
          {/* A wide article's blocks are the grid's own items, as live's (article.module.css); a standard one's body is columns 3 to 10. */}
          <Show when={text("variant") === "wide"} fallback={<GridItem class="uf-article-body" desktop={{ col: "3 / 11" }}>{body()}</GridItem>}>
            <div class="uf-article-body">{body()}</div>
          </Show>
        </LayoutGrid>
        <PageSources sources={props.fields.sources} brief wide={text("variant") === "wide"} />
      </article>
    </ArticleContext>
  );
}
