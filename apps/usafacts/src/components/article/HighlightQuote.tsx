import { editable } from "@cms/solid/edit";
import { useArticle } from "./context";
import { scaleOf } from "./theme";

/**
 * A quote set apart in a colored panel: the theme color it names, else the article banner's theme, else magenta, as
 * the live site chooses. The logo drawn behind the quote on the live site is left out.
 */
export default function HighlightQuote(props: { quote?: string; color?: { "500"?: unknown }; id?: string; class?: string }) {
  const article = useArticle();
  const scale = () => scaleOf(props.color?.["500"]) ?? scaleOf(article.theme) ?? "magenta";
  return (
    <figure id={props.id} class={["uf-quote", props.class]} data-scale={scale()}>
      <blockquote>
        <p class="uf-quote-text" data-cms-edit={editable("quote")}>
          {props.quote}
        </p>
      </blockquote>
    </figure>
  );
}
