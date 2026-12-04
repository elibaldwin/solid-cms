import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import type { JSX } from "@solidjs/web";
import { Match, Show, Switch } from "solid-js";
import { Arrow } from "../../../components/newsletter/newsletter";
import { publicHref } from "../../../shared/links";
import { Icon } from "../../../icons/Icon";
import { highlightWords } from "./highlight";

interface Props {
  type?: string;
  title?: RichTextValue;
  description?: RichTextValue;
  eyebrow?: string;
  detail?: string;
  url?: string;
  prompt?: string;
  ctaText?: string;
  ctaUrl?: string;
  buttonText?: string;
  showButton?: boolean;
  buttonUrl?: string;
  image?: ImageAsset;
  color?: string;
  localized?: boolean;
  number?: string;
  numberColor?: string;
  arrowAlignment?: string;
  openInNewWindow?: boolean;
  highlightedText?: string;
  id?: string;
  class?: string;
}

const TYPES = new Set(["Small", "Large", "Number", "NumberLarge", "Stripe", "Highlighted", "Colorful", "Prompt"]);
const NUMBER_COLORS = new Set(["Purple 500", "Indigo 500", "Green 500", "Blue 700", "Lavender 700", "Magenta 500"]);
const COLORS = new Set(["Indigo", "Green", "Yellow", "Blue", "Olive", "Purple"]);

/** A rich text prop's words, typed into on the canvas (AUTHOR-1). */
function Text(props: { class: string; prop: string; doc?: RichTextValue }) {
  return (
    <div class={["uf-rich-text", props.class]} data-cms-edit={editable(props.prop)}>
      <RichText doc={props.doc} />
    </div>
  );
}

type Node = { content?: Node[]; text?: string; marks?: { type: string }[] };
const nodesOf = (node: Node | undefined): Node[] => (node ? [node, ...(node.content ?? []).flatMap(nodesOf)] : []);
const holdsLink = (doc: RichTextValue | undefined) => nodesOf(doc as Node | undefined).some((node) => node.marks?.some((mark) => mark.type === "link"));
const textOf = (doc: RichTextValue | undefined) => nodesOf(doc as Node | undefined).map((node) => node.text ?? "").join("").trim();

/**
 * The card as a link to its page when it has one, else a box. When its words hold a link, the card is a box with its
 * link laid over it and the words' links above that, as HTML has no link inside a link (NEST-1, NEST-2).
 */
function Surface(props: { card: Props; kind: string; button: boolean; children: JSX.Element }) {
  const color = () => (props.kind === "Colorful" && COLORS.has(props.card.color ?? "") ? props.card.color!.toLowerCase() : undefined);
  return (
    <Show
      when={props.card.url && props.kind !== "Prompt" && !props.button}
      fallback={
        <div id={props.card.id} class={["uf-basic-card", props.card.class]} data-type={props.kind.toLowerCase()} data-color={color()}>
          {props.children}
        </div>
      }
    >
      <Show
        when={holdsLink(props.card.title) || holdsLink(props.card.description)}
        fallback={
          <a
            id={props.card.id}
            class={["uf-basic-card", props.card.class]}
            data-type={props.kind.toLowerCase()}
            data-color={color()}
            href={publicHref(props.card.url)}
            target={props.card.openInNewWindow ? "_blank" : undefined}
            rel={props.card.openInNewWindow ? "noopener" : undefined}
          >
            {props.children}
          </a>
        }
      >
        <div id={props.card.id} class={["uf-basic-card", props.card.class]} data-type={props.kind.toLowerCase()} data-color={color()} data-linked="">
          {props.children}
          <a
            class="uf-basic-card-link"
            href={publicHref(props.card.url)}
            target={props.card.openInNewWindow ? "_blank" : undefined}
            rel={props.card.openInNewWindow ? "noopener" : undefined}
          >
            <span class="uf-visually-hidden">{textOf(props.card.title) || "Read more"}</span>
          </a>
        </div>
      </Show>
    </Show>
  );
}

/**
 * A card, in each type the content uses: small and large with an image and an arrow, a number beside or above its
 * title, a stripe with its button, a highlight, a colorful card, and a prompt with the link to add USAFacts to Claude.
 * The prompt's copy button is left out: it would be the only script on its page (COMP-2).
 */
export default function BasicCard(props: Props) {
  const kind = () => (TYPES.has(props.type ?? "") ? props.type! : "Small");
  const numberColor = () => (kind() === "NumberLarge" && NUMBER_COLORS.has(props.numberColor ?? "") ? props.numberColor!.toLowerCase().replace(" ", "-") : undefined);
  // As live's: a large number card with its button on is a box, and the button the link, once it has its words and its URL.
  const buttonMode = () => kind() === "NumberLarge" && Boolean(props.showButton);
  const arrow = () => (["Small", "Large", "Colorful"].includes(kind()) && (props.url || (kind() === "Colorful" && props.detail)) ? true : false);
  return (
    <Surface card={props} kind={kind()} button={buttonMode()}>
      <Switch
        fallback={
          <>
            <Show when={props.number && (kind() === "Number" || kind() === "NumberLarge")}>
              <span class="uf-basic-card-number display-4" style={numberColor() ? { color: `var(--palette-${numberColor()})` } : undefined} data-cms-edit={editable("number")}>
                {props.number}
              </span>
            </Show>
            <Show when={kind() === "Colorful" && props.eyebrow}>
              <span class="uf-basic-card-eyebrow eyebrow" data-cms-edit={editable("eyebrow")}>
                {props.eyebrow}
              </span>
            </Show>
            <Show when={["Small", "Large", "Colorful"].includes(kind()) && props.image}>
              <Image class="uf-basic-card-image" asset={props.image} alt="" sizes="140px" />
            </Show>
            <div class="uf-basic-card-text">
              <Text class={kind() === "Large" || kind() === "NumberLarge" ? "uf-basic-card-title display-3" : "uf-basic-card-title display-4"} prop="title" doc={props.title} />
              <Show when={props.description && kind() !== "Number"}>
                <Text class={kind() === "NumberLarge" ? "uf-basic-card-description body-md" : "uf-basic-card-description"} prop="description" doc={props.description} />
              </Show>
              <Show when={kind() === "Small" && props.localized}>
                <span class="uf-basic-card-local body-sm">Local data available</span>
              </Show>
              <Show when={buttonMode() && props.buttonText?.trim() && props.buttonUrl?.trim()}>
                <a
                  class="uf-btn cta-text uf-basic-card-cta"
                  data-look="primary"
                  data-size="small"
                  href={publicHref(props.buttonUrl!.trim())}
                  target={props.openInNewWindow ? "_blank" : undefined}
                  rel={props.openInNewWindow ? "noopener" : undefined}
                >
                  <span data-cms-edit={editable("buttonText")}>{props.buttonText}</span>
                </a>
              </Show>
            </div>
            <Show when={arrow()}>
              <div class="uf-basic-card-foot" data-align={props.arrowAlignment === "left" ? "left" : undefined}>
                <Show when={kind() === "Colorful" && props.detail}>
                  <span class="uf-basic-card-detail eyebrow" data-cms-edit={editable("detail")}>
                    {props.detail}
                  </span>
                </Show>
                <Show when={props.url}>
                  <span class="uf-basic-card-arrow" aria-hidden="true">
                    <Arrow />
                  </span>
                </Show>
              </div>
            </Show>
          </>
        }
      >
        <Match when={kind() === "Stripe"}>
          <Text class="uf-basic-card-title display-4" prop="title" doc={props.title} />
          <Show when={props.description}>
            <Text class="uf-basic-card-description body-md" prop="description" doc={props.description} />
          </Show>
          <Show when={props.url}>
            <span class="uf-btn uf-basic-card-button" data-look="outline" data-size="small" data-cms-edit={editable("buttonText")}>
              {props.buttonText?.trim() || "Read more"}
            </span>
          </Show>
        </Match>
        <Match when={kind() === "Highlighted"}>
          <Text class="uf-basic-card-title badge-text" prop="title" doc={props.title} />
          <Show when={props.description}>
            <Text class="uf-basic-card-description" prop="description" doc={highlightWords(props.description, props.highlightedText)} />
          </Show>
        </Match>
        <Match when={kind() === "Prompt"}>
          <div class="uf-basic-card-text">
            <Text class="uf-basic-card-title display-4" prop="title" doc={props.title} />
            <Show when={props.prompt?.trim()}>
              <p class="uf-basic-card-prompt body-sm" data-cms-edit={editable("prompt")}>
                {props.prompt}
              </p>
            </Show>
          </div>
          <a class="uf-btn" data-look="primary" data-full="" href={publicHref(props.ctaUrl?.trim() || "https://claude.ai/directory/connectors/usafacts-connector")} target="_blank" rel="noopener">
            <span data-cms-edit={editable("ctaText")}>{props.ctaText?.trim() || "Add USAFacts to Claude"}</span>
            <Icon name="open-external" class="uf-btn-icon" />
          </a>
        </Match>
      </Switch>
    </Surface>
  );
}
