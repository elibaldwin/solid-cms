import { editable } from "@cms/solid/edit";
import { For } from "solid-js";

interface MenuTeaser {
  title: string;
  path: string;
  service: string;
  intro?: string;
  location: { title: string };
}

/** Every menu, by restaurant. */
export default function MenuLinks(props: { heading: string; menus: { items: MenuTeaser[] }; class?: string; id?: string }) {
  const byPlace = () => {
    const groups = new Map<string, MenuTeaser[]>();
    for (const menu of props.menus.items) groups.set(menu.location.title, [...(groups.get(menu.location.title) ?? []), menu]);
    return [...groups].sort(([a], [b]) => a.localeCompare(b));
  };
  return (
    <section id={props.id} class={["salt-menu-links", props.class]} aria-label={props.heading}>
      <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      <div class="salt-menu-groups">
        <For each={byPlace()}>
          {([place, menus]) => (
            <div>
              <h3>{place}</h3>
              <ul>
                <For each={menus}>
                  {(menu) => (
                    <li>
                      <a href={menu.path}>{menu.title}</a>
                    </li>
                  )}
                </For>
              </ul>
            </div>
          )}
        </For>
      </div>
    </section>
  );
}
