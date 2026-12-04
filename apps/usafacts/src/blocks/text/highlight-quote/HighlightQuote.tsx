import { editable } from "@cms/solid/edit";
import { Icon } from "../../../icons/Icon";
import { useArticle } from "../../../pages/article-page/context";
import { scaleOf } from "../../../design/theme";

/**
 * A quote set apart in a colored panel: the theme color it names, else the article banner's theme, else magenta, as
 * the live site chooses, with the site's logo drawn large behind it in a deeper shade (highlight-quote.tsx).
 */
export default function HighlightQuote(props: { quote?: string; color?: { "500"?: unknown }; id?: string; class?: string }) {
  const article = useArticle();
  const scale = () => scaleOf(props.color?.["500"]) ?? scaleOf(article.theme) ?? "magenta";
  return (
    <figure id={props.id} class={["uf-quote", props.class]} data-scale={scale()}>
      <Icon name="logo-crop" class="uf-quote-mark" />
      <blockquote>
        <p class="uf-quote-text display-2" data-cms-edit={editable("quote")}>
          {props.quote}
        </p>
      </blockquote>
    </figure>
  );
}
