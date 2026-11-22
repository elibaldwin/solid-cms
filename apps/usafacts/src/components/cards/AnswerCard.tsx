import { Match, Show, Switch } from "solid-js";
import { Arrow } from "../newsletter/newsletter";

interface CardData {
  title?: string;
  preHeading?: string;
  sources?: string[];
  image?: string;
}

interface AnswerPage {
  title?: string;
  path?: string;
  answerCard?: CardData;
}

const sourcesLine = (sources: readonly string[] | undefined) =>
  sources && sources.length > 0 ? `Source: ${sources[0]}${sources.length > 1 ? ` & ${sources.length - 1} more` : ""}` : undefined;

/**
 * A card for an answer page (REL-3), read through its reference: the page's card, its title and address as they are
 * now. Large cards show the card's image of its chart; the live chart itself is left out (COMP-3).
 */
export default function AnswerCard(props: { answerPage?: unknown; openInSameWindow?: boolean; backgroundColor?: string; size?: string; id?: string; class?: string }) {
  const page = () => props.answerPage as AnswerPage | undefined;
  const card = () => page()?.answerCard;
  const title = () => card()?.title || page()?.title;
  const size = () => (props.size === "small" || props.size === "aside" ? props.size : "large");
  return (
    <Show when={page()?.path && title()}>
      <a
        id={props.id}
        class={["uf-answer-card", props.class]}
        data-size={size()}
        data-background={props.backgroundColor === "white" ? "white" : "grey"}
        href={page()!.path}
        target={props.openInSameWindow ? undefined : "_blank"}
        rel={props.openInSameWindow ? undefined : "noopener"}
      >
        <span class="uf-answer-card-text">
          <Show when={card()?.preHeading}>
            <span class="uf-answer-card-pre">{card()!.preHeading}</span>
          </Show>
          <span class="uf-answer-card-title">{title()}</span>
          <Show when={size() === "large" && sourcesLine(card()?.sources)}>{(line) => <span class="uf-answer-card-sources">{line()}</span>}</Show>
        </span>
        <Switch>
          <Match when={size() === "large" && card()?.image}>{(image) => <img class="uf-answer-card-image" src={image()} alt="" width="298" height="239" loading="lazy" />}</Match>
          <Match when={size() !== "large"}>
            <span class="uf-round-arrow" aria-hidden="true">
              <Arrow />
            </span>
          </Match>
        </Switch>
      </a>
    </Show>
  );
}
