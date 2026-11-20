import { For, Show } from "solid-js";

interface Item {
  label: string;
  to: { href: string | null };
  children?: Item[];
}

function Items(props: { items: Item[] }) {
  return (
    <ul>
      <For each={props.items}>
        {(item) => (
          <li>
            {/* An item whose page can't be read is still named, but leads nowhere. */}
            <Show when={item.to.href} fallback={<span>{item.label}</span>}>
              <a href={item.to.href ?? undefined}>{item.label}</a>
            </Show>
            <Show when={(item.children?.length ?? 0) > 0}>
              <Items items={item.children ?? []} />
            </Show>
          </li>
        )}
      </For>
    </ul>
  );
}

/** One of the site's menus, as nested lists of links. */
export default function SiteMenu(props: { menu: { name: string; items?: Item[] }; class?: string; id?: string }) {
  return (
    <nav id={props.id} class={props.class} aria-label={props.menu.name}>
      <Items items={props.menu.items ?? []} />
    </nav>
  );
}
