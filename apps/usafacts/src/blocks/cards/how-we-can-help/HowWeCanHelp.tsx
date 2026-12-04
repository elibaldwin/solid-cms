import { editable, isEditing } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { For, Show } from "solid-js";
import { Arrow } from "../../../components/newsletter/newsletter";
import { publicHref } from "../../../shared/links";
import { imageOf } from "../../../shared/anchor";
import { SearchCardButton } from "../../../components/search/SearchCard";
import { LayoutGrid } from "../../layout/layout-grid/LayoutGrid";

interface Card {
  kind?: string;
  heading?: string;
  searchDescription?: string;
  example1?: string;
  example2?: string;
  example3?: string;
  type?: string;
  title?: RichTextValue;
  description?: RichTextValue;
  url?: string;
  image?: ImageAsset | { asset?: ImageAsset };
  localized?: boolean;
  openInNewWindow?: boolean;
}

interface Group {
  label?: string;
  color?: string;
  cards?: Card[];
}

const MAX = 3;
const COLORS = new Set(["Indigo", "Green", "Yellow", "Blue", "Olive", "Purple"]);

const colorOf = (group: Group | undefined) => (COLORS.has(group?.color ?? "") ? group!.color!.toLowerCase() : "indigo");
/** The kinds drawn here: a basic card, or the search card. Another kind isn't shown, as on the live site. */
const drawn = (card: Card) => !card.kind || card.kind === "Basic" || card.kind === "Search";

/** A basic card, small or large, its words typed into on the canvas under the card's own path (AUTHOR-1). */
function BasicCard(props: { card: Card; path: string }) {
  const type = () => (props.card.type === "Small" ? "small" : "large");
  const body = () => (
    <>
      <Show when={imageOf(props.card.image)}>{(image) => <Image class="uf-basic-card-image" asset={image()} alt="" sizes="140px" />}</Show>
      <div class="uf-basic-card-text">
        <div class={type() === "large" ? "uf-rich-text uf-basic-card-title display-3" : "uf-rich-text uf-basic-card-title display-4"} data-cms-edit={editable(`${props.path}.title`)}>
          <RichText doc={props.card.title} />
        </div>
        <Show when={props.card.description}>
          <div class="uf-rich-text uf-basic-card-description" data-cms-edit={editable(`${props.path}.description`)}>
            <RichText doc={props.card.description} />
          </div>
        </Show>
        <Show when={type() === "small" && props.card.localized}>
          <span class="uf-basic-card-local body-sm">Local data available</span>
        </Show>
      </div>
      <Show when={props.card.url?.trim()}>
        <div class="uf-basic-card-foot">
          <span class="uf-basic-card-arrow" aria-hidden="true">
            <Arrow />
          </span>
        </div>
      </Show>
    </>
  );
  return (
    <Show when={props.card.url?.trim()} fallback={<div class="uf-basic-card" data-type={type()}>{body()}</div>}>
      <a
        class="uf-basic-card"
        data-type={type()}
        href={publicHref(props.card.url!.trim())}
        target={props.card.openInNewWindow ? "_blank" : undefined}
        rel={props.card.openInNewWindow ? "noopener" : undefined}
      >
        {body()}
      </a>
    </Show>
  );
}

function Cards(props: { group: Group; at: number }) {
  const cards = () =>
    (props.group.cards ?? [])
      .map((card, index) => ({ card, index }))
      .filter((each) => drawn(each.card))
      .slice(0, MAX);
  return (
    <div class="uf-help-cards" data-count={cards().length}>
      <For each={cards()}>
        {(each) => (
          <div class="uf-help-slot">
            <Show when={each.card.kind === "Search"} fallback={<BasicCard card={each.card} path={`groups.${props.at}.cards.${each.index}`} />}>
              <SearchCardButton
                heading={each.card.heading}
                description={each.card.searchDescription}
                examples={[each.card.example1, each.card.example2, each.card.example3]}
                edit={{ heading: `groups.${props.at}.cards.${each.index}.heading`, description: `groups.${props.at}.cards.${each.index}.searchDescription` }}
              />
            </Show>
          </div>
        )}
      </For>
    </div>
  );
}

/**
 * How the site helps a reader: a band in the group's color with up to three cards. With more than one group, the
 * groups are options that each show their cards, chosen with no script; the band takes the chosen group's color.
 */
export default function HowWeCanHelp(props: { label?: string; groups?: Group[]; id?: string; class?: string }) {
  const groups = () => (props.groups ?? []).slice(0, MAX).filter((group) => isEditing() || (group.cards ?? []).some(drawn));
  const name = () => `${props.id ?? "help"}-group`;
  return (
    <Show when={groups().length > 0}>
      <LayoutGrid as="section" id={props.id} class={["uf-help", props.class]} data-color={colorOf(groups()[0])} data-groups={groups().length > 1 ? "" : undefined}>
        <div class="uf-help-inner">
          <h2 class="uf-help-title display-2" data-cms-edit={editable("label")}>
            {props.label}
          </h2>
          <Show when={groups().length > 1} fallback={<Cards group={groups()[0]!} at={0} />}>
            <div class="uf-help-groups">
              <For each={groups()}>
                {(group, index) => (
                  <input class="uf-help-pick" type="radio" name={name()} id={`${name()}-${index()}`} value={String(index())} data-color={colorOf(group)} checked={index() === 0} />
                )}
              </For>
              <div class="uf-help-tabs">
                <For each={groups()}>
                  {(group, index) => (
                    <label class="uf-help-tab display-4" for={`${name()}-${index()}`}>
                      <span data-cms-edit={editable(`groups.${index()}.label`)}>{group.label}</span>
                    </label>
                  )}
                </For>
              </div>
              <div class="uf-help-panels">
                <For each={groups()}>
                  {(group, index) => (
                    <div class="uf-help-panel">
                      <Cards group={group} at={index()} />
                    </div>
                  )}
                </For>
              </div>
            </div>
          </Show>
        </div>
      </LayoutGrid>
    </Show>
  );
}
