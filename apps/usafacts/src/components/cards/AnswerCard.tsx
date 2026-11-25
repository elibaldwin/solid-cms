import { Show } from "solid-js";
import FlourishLive from "../answer/FlourishLive";
import { Arrow } from "../newsletter/newsletter";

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
const HEIGHTS = { large: { mobile: "239px", tablet: "239px", desktop: "239px" }, small: { mobile: "239px", tablet: "150px", desktop: "150px" } };

/**
 * The card's chart, drawn live in the template its content stores (page-card.tsx's MediaDisplay), with the card's
 * picture of it until it has drawn and whenever it can't be; with no chart, the picture.
 */
function Media(props: { card: CardData | undefined; title: string; size: "large" | "small" }) {
  return (
    <span class="uf-answer-card-media">
      <Show when={props.card?.chart} fallback={<Show when={props.card?.image}>{(image) => <img src={image()} alt={props.title} width="298" height="239" loading="lazy" />}</Show>}>
        <FlourishLive json={props.card!.chart} skeletonHeight={HEIGHTS[props.size]} card={{ image: props.card?.image, alt: props.title }} />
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
        <span class="uf-answer-card-pre">{card()!.preHeading}</span>
      </Show>
      <span class="uf-answer-card-title">{title()}</span>
    </>
  );
  return (
    <Show when={page()?.path && title()}>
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
                    <span class="uf-btn uf-btn-cta" data-look="outline" data-size="small">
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
                <Show when={sourcesLine(card()?.sources)}>{(line) => <span class="uf-answer-card-sources">{line()}</span>}</Show>
              </span>
              <span class="uf-answer-card-cta" data-from-md="">
                <span class="uf-btn uf-answer-card-more" data-look="outline">
                  Learn more
                </span>
              </span>
            </span>
            <Media card={card()} title={title()!} size="large" />
            <span class="uf-answer-card-cta" data-below-md="">
              <span class="uf-btn uf-answer-card-more" data-look="outline">
                Learn more
              </span>
            </span>
          </Show>
        </span>
      </a>
    </Show>
  );
}
