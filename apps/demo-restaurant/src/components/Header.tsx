import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";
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
 * Saltgrass Kitchen's header, on every page (REGION-1): the name and tagline, the menu, the booking button and the scheme switch. Its
 * links are its own field. On a phone they fold into a disclosure, the same links drawn another way.
 */
export default function Header(props: { tagline: string; links: readonly HeaderLink[]; schemeSwitch: boolean; booking?: { label?: string; to?: { href: string | null } } | null; class?: string; id?: string }) {
  const links = () => props.links ?? [];
  return (
    <>
      <div id={props.id} class={["salt-brand", props.class]}>
        <a href="/" class="salt-brand-link" aria-label="Saltgrass Kitchen, home">
        <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
          <rect width="48" height="48" rx="24" fill="currentColor" />
          <circle class="salt-brand-sun" cx="24" cy="19" r="7" />
          <path class="salt-brand-waves" d="M9 29c3 0 3-2 5-2s2 2 5 2 3-2 5-2 2 2 5 2 3-2 5-2 2 2 5 2M11 35c3 0 3-2 5-2s2 2 4 2 3-2 4-2 2 2 4 2 3-2 4-2 2 2 4 2" />
        </svg>
          <span>Saltgrass Kitchen</span>
        </a>
        <p class="salt-brand-tagline" data-cms-edit={editable("tagline")}>
          {props.tagline}
        </p>
      </div>
      <nav class="salt-menu" data-look="bar" aria-label="Saltgrass">
        <Links links={links()} />
      </nav>
      <Show when={props.booking?.label}>
        <a class="cms-button" href={props.booking?.to?.href ?? undefined}>
          <span data-cms-edit={editable("booking.label")}>{props.booking!.label}</span>
        </a>
      </Show>
      <Show when={props.schemeSwitch}>
        <SchemeToggle label="Color scheme" />
      </Show>
      <nav class="salt-menu-mobile" aria-label="Saltgrass">
        <details>
          <summary>Menu</summary>
          <Links links={links()} />
        </details>
      </nav>
    </>
  );
}
