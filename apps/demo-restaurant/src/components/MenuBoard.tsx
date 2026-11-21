import { Image } from "@cms/solid/image";
import { For, Show, createEffect, createMemo, createSignal } from "solid-js";
import { DIETARY_LABELS, price, type Dietary, type Dish, type MenuSection } from "../menu";

const DIETS = Object.keys(DIETARY_LABELS) as Dietary[];

/**
 * A menu, section by section, with a filter for dietary needs. The whole menu is in the page; the filter only hides
 * what doesn't fit, and keeps the choice in the address (?diet=vegan,gluten-free) so it can be shared.
 */
export default function MenuBoard(props: { menu: { items: { title: string; sections?: MenuSection[] }[] }; class?: string; id?: string }) {
  const sections = () => props.menu.items[0]?.sections ?? [];
  const all = createMemo(() => sections().flatMap((section) => section.dishes ?? []));
  const [chosen, setChosen] = createSignal<Dietary[]>([]);
  createEffect(
    () => true,
    () => {
      const asked = (new URLSearchParams(location.search).get("diet") ?? "").split(",").filter((each): each is Dietary => DIETS.includes(each as Dietary));
      if (asked.length > 0) setChosen(asked);
    },
  );
  const fits = (dish: Dish) => chosen().every((diet) => dish.dietary?.includes(diet));
  const shown = createMemo(() => all().filter(fits).length);
  const toggle = (diet: Dietary) => {
    const next = chosen().includes(diet) ? chosen().filter((each) => each !== diet) : [...chosen(), diet];
    setChosen(next);
    const url = new URL(location.href);
    if (next.length > 0) url.searchParams.set("diet", next.join(","));
    else url.searchParams.delete("diet");
    history.replaceState(history.state, "", url);
  };
  return (
    <div id={props.id} class={["salt-menu-board", props.class]}>
      <div class="salt-diet-filter" role="group" aria-label="Show only dishes that are">
        <For each={DIETS}>
          {(diet) => (
            <button type="button" class="salt-chip" aria-pressed={chosen().includes(diet) ? "true" : "false"} onClick={() => toggle(diet)}>
              {DIETARY_LABELS[diet].long}
            </button>
          )}
        </For>
        <p class="salt-muted salt-diet-count" role="status">
          {chosen().length === 0 ? `${all().length} dishes` : `${shown()} of ${all().length} dishes`}
        </p>
      </div>
      <Show when={shown() > 0} fallback={<p class="salt-empty">Nothing on this menu is {chosen().map((diet) => DIETARY_LABELS[diet].long.toLowerCase()).join(" and ")}. Ask us: the kitchen can often adapt a dish.</p>}>
        <For each={sections()}>
          {(section) => (
            <Show when={(section.dishes ?? []).some(fits)}>
              <section class="salt-menu-section" aria-labelledby={`section-${section.id}`}>
                <h2 id={`section-${section.id}`}>{section.title}</h2>
                <Show when={section.note}>{(note) => <p class="salt-muted">{note()}</p>}</Show>
                <ul class="salt-dishes">
                  <For each={(section.dishes ?? []).filter(fits)}>
                    {(dish) => (
                      <li class="salt-dish" data-sold-out={dish.soldOut ? "" : undefined}>
                        <div class="salt-dish-text">
                          <h3>
                            {dish.title}
                            <Show when={dish.soldOut}>
                              <span class="salt-badge"> Sold out</span>
                            </Show>
                          </h3>
                          <Show when={dish.description}>{(description) => <p>{description()}</p>}</Show>
                          <Show when={(dish.dietary?.length ?? 0) > 0}>
                            <ul class="salt-diet-tags" aria-label="Dietary">
                              <For each={dish.dietary}>
                                {(diet) => (
                                  <li>
                                    <abbr title={DIETARY_LABELS[diet].long}>{DIETARY_LABELS[diet].short}</abbr>
                                  </li>
                                )}
                              </For>
                            </ul>
                          </Show>
                        </div>
                        <Show when={price(dish.price)}>{(text) => <p class="salt-dish-price">{text()}</p>}</Show>
                        <Show when={dish.photo}>{(photo) => <Image class="salt-dish-photo" asset={photo()} ratio="1:1" sizes="5rem" />}</Show>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            </Show>
          )}
        </For>
      </Show>
    </div>
  );
}
