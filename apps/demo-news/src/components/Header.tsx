import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";
import Logo from "./Logo";
import SchemeToggle from "./SchemeToggle";

export interface HeaderLink {
  label: string;
  to: { href: string | null };
}

/** The links, as a list: the bar on a wide screen, the disclosure on a narrow one, from the same field. */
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
 * The Ledger's header, on every page (REGION-1): the paper's name and tagline, the scheme switch, and the sections.
 * Its links are its own field. On a phone they fold into a disclosure, the same links drawn another way.
 */
export default function Header(props: { tagline: string; links: readonly HeaderLink[]; schemeSwitch: boolean; class?: string; id?: string }) {
  const links = () => props.links ?? [];
  return (
    <>
      <div id={props.id} class={["ledger-masthead", props.class]}>
        <a class="ledger-brand" href="/" aria-label="The Harbor Ledger, front page">
          <Logo />
          <span class="ledger-brand-name">The Harbor Ledger</span>
        </a>
        <p class="ledger-tagline" data-cms-edit={editable("tagline")}>
          {props.tagline}
        </p>
      </div>
      <Show when={props.schemeSwitch}>
        <SchemeToggle label="Color scheme" />
      </Show>
      <nav class="ledger-menu" data-look="bar" aria-label="Sections">
        <Links links={links()} />
      </nav>
      <nav class="ledger-menu-mobile" aria-label="Sections">
        <details>
          <summary>Sections</summary>
          <Links links={links()} />
        </details>
      </nav>
    </>
  );
}
