import { For, Show } from "solid-js";

interface Item {
  label: string;
  to: { href: string | null };
  children?: Item[];
}

/** One of the site's menus: a bar of sections under the masthead, or columns of links in the footer. */
export default function SiteMenu(props: { menu: { name: string; items?: Item[] }; look: string; class?: string; id?: string }) {
  return (
    <nav id={props.id} class={["ledger-menu", props.class]} data-look={props.look} aria-label={props.menu.name}>
      <ul>
        <For each={props.menu.items ?? []}>
          {(item) => (
            <li>
              <Show when={item.to.href} fallback={<span>{item.label}</span>}>
                <a href={item.to.href ?? undefined}>{item.label}</a>
              </Show>
              <Show when={(item.children?.length ?? 0) > 0}>
                <ul>
                  <For each={item.children}>{(child) => <li><Show when={child.to.href} fallback={<span>{child.label}</span>}><a href={child.to.href ?? undefined}>{child.label}</a></Show></li>}</For>
                </ul>
              </Show>
            </li>
          )}
        </For>
      </ul>
    </nav>
  );
}
