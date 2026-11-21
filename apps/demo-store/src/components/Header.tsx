import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";
import CartDrawer from "./CartDrawer";
import SchemeToggle from "./SchemeToggle";

export interface HeaderLink {
  label: string;
  to: { href: string | null };
}

/** The links, as a list: the bar on a wide screen, the disclosure on a phone, from the same field. */
function Links(props: { links: readonly HeaderLink[] }) {
  return (
    <ul>
      <For each={props.links}>
        {(link, index) => (
          <li>
            <Show when={link.to?.href} fallback={<span data-cms-edit={editable(`links.${index()}.label`)}>{link.label}</span>}>
              <a href={link.to.href ?? undefined} data-cms-edit={editable(`links.${index()}.label`)}>
                {link.label}
              </a>
            </Show>
          </li>
        )}
      </For>
    </ul>
  );
}

/**
 * Fernhill Supply's header, on every page (REGION-1): the name and tagline, the menu, the basket and the scheme switch. Its
 * links are its own field. On a phone they fold into a disclosure, the same links drawn another way.
 */
export default function Header(props: { tagline: string; links: readonly HeaderLink[]; schemeSwitch: boolean; class?: string; id?: string }) {
  const links = () => props.links ?? [];
  return (
    <>
      <div id={props.id} class={["fern-brand", props.class]}>
        <a href="/" class="fern-brand-link" aria-label="Fernhill Supply, home">
        <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">
          <rect width="48" height="48" rx="12" fill="currentColor" />
          <path class="fern-brand-hill" d="M10 36 L20 18 L26 28 L30 22 L38 36 Z" />
          <circle class="fern-brand-sun" cx="33" cy="14" r="3.5" />
        </svg>
          <span>Fernhill Supply</span>
        </a>
        <p class="fern-brand-tagline" data-cms-edit={editable("tagline")}>
          {props.tagline}
        </p>
      </div>
      <nav class="fern-menu" data-look="bar" aria-label="Shop">
        <Links links={links()} />
      </nav>
      <CartDrawer />
      <Show when={props.schemeSwitch}>
        <SchemeToggle label="Color scheme" />
      </Show>
      <nav class="fern-menu-mobile" aria-label="Shop">
        <details>
          <summary>Menu</summary>
          <Links links={links()} />
        </details>
      </nav>
    </>
  );
}
