import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";

interface FooterLink {
  label: string;
  to: { href: string | null };
}
interface FooterGroup {
  heading: string;
  to?: { href: string | null } | null;
  links?: FooterLink[];
}

/** The Ledger's footer, on every page (REGION-1): columns of links under their headings, and a note. */
export default function Footer(props: { groups: readonly FooterGroup[]; note?: string; class?: string; id?: string }) {
  return (
    <div id={props.id} class={["ledger-footer-inner", props.class]}>
      <nav class="ledger-menu" data-look="columns" aria-label="More from the Ledger">
        <ul>
          <For each={props.groups ?? []}>
            {(group, at) => (
              <li>
                <Show when={group.to?.href} fallback={<span data-cms-edit={editable(`groups.${at()}.heading`)}>{group.heading}</span>}>
                  <a href={group.to?.href ?? undefined} data-cms-edit={editable(`groups.${at()}.heading`)}>
                    {group.heading}
                  </a>
                </Show>
                <Show when={(group.links?.length ?? 0) > 0}>
                  <ul>
                    <For each={group.links}>
                      {(link, index) => (
                        <li>
                          <Show when={link.to?.href} fallback={<span data-cms-edit={editable(`groups.${at()}.links.${index()}.label`)}>{link.label}</span>}>
                            <a href={link.to.href ?? undefined} data-cms-edit={editable(`groups.${at()}.links.${index()}.label`)}>
                              {link.label}
                            </a>
                          </Show>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </nav>
      <Show when={props.note}>
        <p class="ledger-footer-note" data-cms-edit={editable("note")}>
          {props.note}
        </p>
      </Show>
    </div>
  );
}
