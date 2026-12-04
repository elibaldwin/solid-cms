import type { JSX } from "@solidjs/web";
import { For, Show, createEffect, createMemo, createSignal, onSettled } from "solid-js";
import { Icon } from "../../../icons/Icon";
import { Panel } from "../../../shared/Panel";
import { decodePlaces, foldText, rankPlaces, type Findable } from "./match";
import type { PlaceBlock } from "./places";

/** What the panel says when nothing matches: its first words, set apart, and the rest. */
export interface PickMissing {
  lead: string;
  rest: string;
}

/** Matches drawn at most; the count beyond is said. */
const LIMIT = 50;

/** A short list's own rows, as the search finds them: the picker that has no places searches what it shows. */
function rowsOf(panel: Element | null | undefined): Findable[] {
  return [...(panel?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [])]
    .filter((link) => !link.closest("[hidden]"))
    .map((link) => {
      const label = (link.querySelector(".uf-picker-label")?.textContent ?? link.textContent ?? "").trim();
      const sub = link.querySelector(".uf-picker-sub")?.textContent ?? "";
      return { label, sub, href: link.getAttribute("href") ?? "", names: [foldText(label)], others: sub ? [foldText(sub)] : [] };
    });
}

/**
 * The picker's sheet (PICK-1, PICK-2, PLACES), an island (ISLAND-3): the live picker's left panel, its first list the
 * static children it is given (PLACES-1), and with script a search field that draws a link for each match, to fifty
 * with the count beyond, from the question's places (held once by the page) or from its own rows (PLACES-2). Without
 * script it opens on the first list and offers no field (PLACES-4). The arrow keys move between the field and the rows.
 */
export default function Picker(props: { id: string; label: string; hint: string; places?: PlaceBlock; missing: PickMissing; motion?: "seo"; children?: JSX.Element }): JSX.Element {
  const [query, setQuery] = createSignal("");
  const [ready, setReady] = createSignal(false);
  let body: HTMLDivElement | undefined;
  let field: HTMLInputElement | undefined;
  let findable: Findable[] | undefined;
  const first = () => body?.querySelector<HTMLElement>(":scope > .uf-picker-panel");
  // The places are read, and decoded, when the reader first types.
  const found = createMemo(() => {
    const asked = query();
    if (!foldText(asked)) return undefined;
    findable ??= props.places ? decodePlaces(props.places) : rowsOf(first());
    return rankPlaces(findable, asked);
  });
  const beyond = () => Math.max(0, (found()?.length ?? 0) - LIMIT);
  // The first list is the page's own markup, so it is hidden in place while matches show, never drawn again.
  createEffect(
    () => found() !== undefined,
    (searching) => {
      const list = first();
      if (list) list.hidden = searching;
    },
  );
  onSettled(() => {
    for (const each of body?.querySelectorAll<HTMLElement>("[data-script-only]") ?? []) each.hidden = false;
    setReady(true);
  });
  const links = () => {
    const shown = body?.querySelector(".uf-picker-results:not([hidden])") ?? first();
    return [...(shown?.querySelectorAll<HTMLElement>("a[href]") ?? [])].filter((link) => link.offsetParent !== null);
  };
  const move = (event: KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const all = links();
    const at = all.indexOf(event.target as HTMLElement);
    const fromField = event.target === field;
    if (at < 0 && !fromField) return;
    const next = fromField ? (event.key === "ArrowDown" ? all[0] : undefined) : event.key === "ArrowDown" ? all[at + 1] : at > 0 ? all[at - 1] : field;
    event.preventDefault();
    next?.focus();
  };
  return (
    <Panel id={props.id} side="left" class="uf-picker-sheet" headClass="uf-picker-head" label={props.label} data-motion={props.motion} onKeyDown={move}>
      <div class="uf-picker-top">
        <button type="button" class="uf-picker-back" command="close" commandfor={props.id} aria-label="Back">
          <Icon name="arrow-left-22" />
        </button>
        <label class="uf-picker-search" hidden={!ready()}>
          <Icon name="search-22" />
          <input ref={field} class="body-md" type="text" size={1} placeholder={props.hint} aria-label="Search" autocomplete="off" onInput={(event) => setQuery(event.currentTarget.value)} />
        </label>
      </div>
      <div class="uf-modal-main">
        <div ref={body} class="uf-modal-body uf-picker-body">
          {props.children}
          <div class="uf-picker-results" hidden={found() === undefined}>
            <nav class="uf-picker-panel body-md" aria-label="Matches">
              <ul>
                <For each={found()?.slice(0, LIMIT) ?? []}>
                  {(place) => (
                    <li>
                      <a href={place.href}>
                        <span class="uf-picker-name">
                          <span class="uf-picker-label">{place.label}</span>
                          <Show when={place.sub}>
                            <span class="uf-picker-sub body-sm">{place.sub}</span>
                          </Show>
                        </span>
                        <Icon name="arrow-right-16" class="uf-picker-go" />
                      </a>
                    </li>
                  )}
                </For>
              </ul>
            </nav>
            <p class="uf-picker-overflow body-sm" hidden={beyond() === 0}>
              {beyond() > 0 ? `${beyond()} more match. Type more of the name to narrow the list.` : ""}
            </p>
            <p class="uf-picker-none body-sm" hidden={found()?.length !== 0}>
              <Icon name="globe-16" />
              <span>
                <span class="uf-picker-note-lead">{props.missing.lead}</span>
                {props.missing.rest}
              </span>
            </p>
          </div>
        </div>
      </div>
    </Panel>
  );
}
