import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import Button from "../../../components/button/Button";
import { ButtonIcon, buttonIcon, lookOf } from "../../../components/button/look";
import { publicHref } from "../../../shared/links";

interface CardButton {
  title?: string;
  url?: string;
  fill?: boolean;
  color?: string;
  iconPosition?: string;
  iconName?: string;
  linkType?: string;
  downloadFileName?: string;
  openInNewWindow?: boolean;
}

interface Props {
  title?: RichTextValue;
  description?: RichTextValue;
  image?: ImageAsset;
  background?: string;
  buttonAlignment?: string;
  button1?: CardButton;
  button2?: CardButton;
  id?: string;
  class?: string;
}

/** The colors made for a grey, dark or branded surface: on a white card they would vanish, so they are drawn as Default. */
const FOR_DARK_OR_GREY = new Set(["Light grey", "Light grey on grey", "White on dark", "White on brand"]);

/** A path on this site, where a download link can name the file it saves. */
const onThisSite = (url: string | undefined) => Boolean(url && url.startsWith("/") && !url.startsWith("//"));

/** The button's look and words as a span: the card is already the link. */
function ButtonFace(props: { button: CardButton; prop: string }) {
  const icon = () => (props.button.iconPosition && props.button.iconPosition !== "None" && buttonIcon(props.button.iconName, "Small") ? props.button.iconPosition : undefined);
  return (
    <span class="uf-btn cta-text uf-button-card-btn" data-look={lookOf(props.button)} data-size="small" data-icon={icon() === "Alone" ? "alone" : undefined}>
      <Show when={icon() === "Left" || icon() === "Alone"}>
        <ButtonIcon name={props.button.iconName} size="Small" />
      </Show>
      <Show when={icon() === "Alone"} fallback={<span data-cms-edit={editable(`${props.prop}.title`)}>{props.button.title}</span>}>
        <span class="uf-visually-hidden">{props.button.title}</span>
      </Show>
      <Show when={icon() === "Right"}>
        <ButtonIcon name={props.button.iconName} size="Small" />
      </Show>
      <Show when={props.button.iconPosition && props.button.iconPosition !== "None" && props.button.iconName && !icon()}>
        <ButtonIcon name={props.button.iconName} />
      </Show>
    </span>
  );
}

/**
 * A card with a title, a description, an image and up to two buttons, on grey or white. With one button the whole card
 * is its link; with two, each button is its own. Clicks aren't tracked (QUIET-2).
 */
export default function ButtonCard(props: Props) {
  const white = () => props.background === "White";
  const fitted = (button: CardButton): CardButton => (white() && FOR_DARK_OR_GREY.has(button.color ?? "") ? { ...button, color: "Default" } : button);
  const buttons = () =>
    (
      [
        ["button1", props.button1],
        ["button2", props.button2],
      ] as const
    ).flatMap(([prop, button]) => (button?.title?.trim() && button.url?.trim() ? [{ prop, button: fitted(button) }] : []));
  const single = () => (buttons().length === 1 ? buttons()[0] : undefined);
  const body = (): JSX.Element => (
    <>
      <Show when={props.image}>
        <Image class="uf-button-card-image" asset={props.image} alt="" sizes="140px" />
      </Show>
      <div class="uf-button-card-text">
        <div class="uf-rich-text uf-button-card-title display-4" data-cms-edit={editable("title")}>
          <RichText doc={props.title} />
        </div>
        <Show when={props.description}>
          <div class="uf-rich-text uf-button-card-description body-md" data-cms-edit={editable("description")}>
            <RichText doc={props.description} />
          </div>
        </Show>
      </div>
      <div class="uf-button-card-buttons" data-align={props.buttonAlignment === "right" ? "right" : undefined}>
        <Show when={single()} fallback={<For each={buttons()}>{(each) => <Button {...each.button} size="Small" class="uf-button-card-btn" />}</For>}>
          {(only) => <ButtonFace button={only().button} prop={only().prop} />}
        </Show>
      </div>
    </>
  );
  return (
    <Show
      when={single()}
      fallback={
        <div id={props.id} class={["uf-button-card", props.class]} data-background={white() ? "white" : undefined}>
          {body()}
        </div>
      }
    >
      {(only) => (
        <a
          id={props.id}
          class={["uf-button-card", props.class]}
          data-background={white() ? "white" : undefined}
          href={publicHref(only().button.url)}
          target={only().button.openInNewWindow ? "_blank" : undefined}
          rel={only().button.openInNewWindow ? "noopener" : undefined}
          download={only().button.linkType === "Download" && onThisSite(only().button.url) ? (only().button.downloadFileName?.replace(/^.*\//, "") ?? "") : undefined}
        >
          {body()}
        </a>
      )}
    </Show>
  );
}
