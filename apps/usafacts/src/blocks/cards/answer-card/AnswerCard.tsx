import { Show } from "solid-js";
import FlourishLive from "../../charts/flourish-live/FlourishLive";
import { Arrow } from "../../../components/newsletter/newsletter";
import { Icon } from "../../../icons/Icon";
import { Bulb } from "../callout/Callout";

interface CardData {
  title?: string;
  preHeading?: string;
  sources?: string[];
  image?: string;
  chart?: unknown;
}

interface AnswerPage {
  title?: string;
  path?: string;
  answerCard?: CardData;
}

const sourcesLine = (sources: readonly string[] | undefined) =>
  sources && sources.length > 0 ? `Source: ${sources[0]}${sources.length > 1 ? ` & ${sources.length - 1} more` : ""}` : undefined;

/** The box live keeps for a card's chart or picture, whether or not it has one. */
const HEIGHTS = {
  aside: { mobile: "59px", tablet: "59px", desktop: "59px" }, large: { mobile: "239px", tablet: "239px", desktop: "239px" }, small: { mobile: "239px", tablet: "150px", desktop: "150px" } };

/**
 * The card's chart, drawn live in the template its content stores (page-card.tsx's MediaDisplay), with the card's
 * picture of it until it has drawn and whenever it can't be; with no chart, the picture.
 */
function Media(props: { card: CardData | undefined; title: string; size: "large" | "small" | "aside" }) {
  return (
    <span class="uf-answer-card-media">
      <Show when={props.card?.chart} fallback={<Show when={props.card?.image}>{(image) => <img src={image()} alt={props.title} width="298" height="239" loading="lazy" />}</Show>}>
        <FlourishLive json={props.card!.chart} skeletonHeight={HEIGHTS[props.size]} card={{ image: props.card?.image, alt: props.title, simplified: props.size === "aside" }} />
      </Show>
    </span>
  );
}

/**
 * A card for an answer page (REL-3), read through its reference: the page's card, its title and address as they are
 * now. An island, for its chart. As live (page-card.tsx): a large card is its heading, title, sources and "Learn more" beside its picture; a
 * small one is its heading and title with a round arrow, its picture beside them from md up. The chart is drawn live,
 * in the card's own template, as live draws it.
 */
export default function AnswerCard(props: { answerPage?: unknown; openInSameWindow?: boolean; backgroundColor?: string; size?: string; id?: string; class?: string }) {
  const page = () => props.answerPage as AnswerPage | undefined;
  const card = () => page()?.answerCard;
  const title = () => card()?.title || page()?.title;
  const size = () => (props.size === "small" || props.size === "aside" ? props.size : "large");
  const heading = () => (
    <>
      <Show when={card()?.preHeading}>
        <span class="uf-answer-card-pre badge-text">{card()!.preHeading}</span>
      </Show>
      <span class="uf-answer-card-title display-3">{title()}</span>
    </>
  );
  const split = () => {
    const words = (title() ?? "").trim().split(/\s+/);
    return { leading: words.slice(0, -1).join(" "), last: words.at(-1) ?? "" };
  };
  return (
    <Show when={page()?.path && title()}>
      <Show
        when={size() !== "aside"}
        fallback={
          // As live's aside page card: in the article's rail, its chart or picture small, then its title after a light
          // bulb, as the aside callout draws it.
          <aside id={props.id} class={["uf-callout-aside uf-answer-aside", props.class]}>
            <a href={page()!.path} target={props.openInSameWindow ? undefined : "_blank"} rel={props.openInSameWindow ? undefined : "noopener"}>
              <span class="uf-answer-aside-media">
                <Media card={card()} title={title()!} size="aside" />
              </span>
              <span class="uf-answer-aside-text">
                <span class="uf-callout-aside-whole headlines-md">
                  <Bulb />
                  <span>{title()}</span>
                </span>
                <span class="uf-callout-aside-inline headlines-md">
                  <Bulb />
                  <span>{split().leading} </span>
                  <span class="uf-callout-aside-last">
                    <span>{split().last}</span>
                    <Icon name="arrow-right-full" class="uf-callout-aside-arrow" />
                  </span>
                </span>
                <Icon name="arrow-right-full" class="uf-callout-aside-arrow uf-callout-aside-side" />
              </span>
            </a>
          </aside>
        }
      >
      <a
        id={props.id}
        class={["uf-answer-card", props.class]}
        data-size={size()}
        href={page()!.path}
        target={props.openInSameWindow ? undefined : "_blank"}
        rel={props.openInSameWindow ? undefined : "noopener"}
      >
        <span class="uf-answer-card-box" data-background={props.backgroundColor === "white" ? "white" : "grey"}>
          <Show
            when={size() === "large"}
            fallback={
              <>
                <span class="uf-answer-card-row">
                  <span class="uf-answer-card-text">{heading()}</span>
                  <span class="uf-round-arrow" aria-hidden="true">
                    <Arrow />
                  </span>
                </span>
                <Show when={size() === "small"}>
                  <span class="uf-answer-card-cta" data-below-md="">
                    <span class="uf-btn cta-text" data-look="outline" data-size="small">
                      Read more
                    </span>
                  </span>
                  <Media card={card()} title={title()!} size="small" />
                </Show>
              </>
            }
          >
            <span class="uf-answer-card-main">
              <span class="uf-answer-card-text">
                {heading()}
                <Show when={sourcesLine(card()?.sources)}>{(line) => <span class="uf-answer-card-sources badge-text">{line()}</span>}</Show>
              </span>
              <span class="uf-answer-card-cta" data-from-md="">
                <span class="uf-btn uf-answer-card-more body-md" data-look="outline">
                  Learn more
                </span>
              </span>
            </span>
            <Media card={card()} title={title()!} size="large" />
            <span class="uf-answer-card-cta" data-below-md="">
              <span class="uf-btn uf-answer-card-more body-md" data-look="outline">
                Learn more
              </span>
            </span>
          </Show>
        </span>
      </a>
      </Show>
    </Show>
  );
}
