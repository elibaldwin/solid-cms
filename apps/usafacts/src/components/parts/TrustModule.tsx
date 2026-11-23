import { editable, isEditing } from "@cms/solid/edit";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { For, Show } from "solid-js";
import { publicHref } from "../../links";

interface Card {
  title?: string;
  body?: RichTextValue;
  showCta?: boolean;
  ctaText?: string;
  ctaUrl?: string;
  ctaOpenInNewWindow?: boolean;
  linkUrl?: string;
  linkOpenInNewWindow?: boolean;
}

interface Props {
  heading?: string;
  description?: RichTextValue;
  mode?: string;
  showStripe?: boolean;
  allowMultipleOpen?: boolean;
  firstCardOpen?: boolean;
  cards?: Card[];
  learnMoreText?: string;
  learnMoreUrl?: string;
  learnMoreStyle?: string;
  learnMorePlacement?: string;
  learnMoreOpenInNewWindow?: boolean;
  id?: string;
  class?: string;
}

const MAX_CARDS = 3;
const blank = (yes: boolean | undefined) => (yes ? "_blank" : undefined);
const opener = (yes: boolean | undefined) => (yes ? "noopener" : undefined);

function Caret() {
  return (
    <span class="uf-trust-caret" aria-hidden="true">
      <svg viewBox="0 0 16 16">
        <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </span>
  );
}

function LearnMore(props: { module: Props }) {
  return (
    <Show when={props.module.learnMoreText?.trim() && props.module.learnMoreUrl?.trim()}>
      <a class="uf-btn uf-trust-more" data-look={props.module.learnMoreStyle === "Fill" ? "primary" : "outline"} href={publicHref(props.module.learnMoreUrl!.trim())} target={blank(props.module.learnMoreOpenInNewWindow)} rel={opener(props.module.learnMoreOpenInNewWindow)}>
        <span data-cms-edit={editable("learnMoreText")}>{props.module.learnMoreText}</span>
      </a>
    </Show>
  );
}

/**
 * Why to trust the site: a heading and its text, beside up to three cards that each open to their text, or each go
 * to a page. The cards are disclosure elements, so no script: with one open at a time, opening one closes the others.
 * The editor keeps them open, so their text can be typed into.
 */
export default function TrustModule(props: Props) {
  const cards = () => (props.cards ?? []).slice(0, MAX_CARDS);
  const links = () => props.mode === "Link cards";
  const group = () => (props.allowMultipleOpen ? undefined : `${props.id ?? "trust"}-cards`);
  return (
    <section id={props.id} class={["uf-trust uf-layout", props.class]}>
      <div class="uf-layout-grid">
        <div class="uf-trust-inner">
          <div class="uf-trust-text">
            <h2 class="uf-trust-heading" data-cms-edit={editable("heading")}>
              {props.heading}
            </h2>
            <Show when={props.description}>
              <div class="uf-trust-description uf-rich-text" data-cms-edit={editable("description")}>
                <RichText doc={props.description} />
              </div>
            </Show>
            <Show when={props.learnMorePlacement === "Under text"}>
              <LearnMore module={props} />
            </Show>
          </div>
          <div class="uf-trust-side">
            <ul class="uf-trust-cards">
              <For each={cards()}>
                {(card, index) => (
                  <li class="uf-trust-card" data-stripe={props.showStripe ? "" : undefined}>
                    <Show
                      when={links()}
                      fallback={
                        <details name={group()} open={isEditing() || (props.firstCardOpen && index() === 0) || undefined}>
                          <summary onClick={(event) => isEditing() && event.preventDefault()}>
                            <h3 class="uf-trust-card-title">
                              <span data-cms-edit={editable(`cards.${index()}.title`)}>{card.title}</span>
                              <Caret />
                            </h3>
                          </summary>
                          <div class="uf-trust-card-body">
                            <Show when={card.body}>
                              <div class="uf-rich-text" data-cms-edit={editable(`cards.${index()}.body`)}>
                                <RichText doc={card.body} />
                              </div>
                            </Show>
                            <Show when={card.showCta && card.ctaText?.trim() && card.ctaUrl?.trim()}>
                              <a class="uf-btn uf-trust-cta" data-look="outline" href={publicHref(card.ctaUrl!.trim())} target={blank(card.ctaOpenInNewWindow)} rel={opener(card.ctaOpenInNewWindow)}>
                                <span data-cms-edit={editable(`cards.${index()}.ctaText`)}>{card.ctaText}</span>
                              </a>
                            </Show>
                          </div>
                        </details>
                      }
                    >
                      <Show
                        when={card.linkUrl?.trim()}
                        fallback={
                          <span class="uf-trust-card-title">
                            <span data-cms-edit={editable(`cards.${index()}.title`)}>{card.title}</span>
                          </span>
                        }
                      >
                        <a class="uf-trust-card-title uf-trust-link" href={publicHref(card.linkUrl!.trim())} target={blank(card.linkOpenInNewWindow)} rel={opener(card.linkOpenInNewWindow)}>
                          <span data-cms-edit={editable(`cards.${index()}.title`)}>{card.title}</span>
                          <Caret />
                        </a>
                      </Show>
                    </Show>
                  </li>
                )}
              </For>
            </ul>
            <Show when={props.learnMorePlacement !== "Under text"}>
              <LearnMore module={props} />
            </Show>
          </div>
        </div>
      </div>
    </section>
  );
}
