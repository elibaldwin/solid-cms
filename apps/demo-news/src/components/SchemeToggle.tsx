import { For, Match, Switch, createEffect, createSignal } from "solid-js";

type Choice = "system" | "light" | "dark";
/** What the page's head adds (`rememberScheme` in the host). The editor's preview has none: there its own switch counts. */
type SchemeWindow = Window & { cmsColorScheme?: (choice: Choice) => void };

const CHOICES: { value: Choice; label: string }[] = [
  { value: "system", label: "Use the system's scheme" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** The scheme on screen: the one a reader chose, or else the system's. */
const onScreen = (): Choice => {
  const scheme = getComputedStyle(document.documentElement).colorScheme;
  return scheme === "light" || scheme === "dark" ? scheme : "system";
};

/**
 * The Ledger's light and dark switch (SITE-4), in the header: the system's scheme, light or dark. The choice is kept
 * by the page's head, which applies it before the next page paints. It sits at the masthead's top right.
 */
export default function SchemeToggle(props: { label: string; class?: string; id?: string }) {
  const [current, setCurrent] = createSignal<Choice>();
  // The server can't know what this reader chose, so every choice is drawn unpressed until the island is running. In
  // the editor's preview the switch does nothing, and shows what a first visit has.
  createEffect(
    () => true,
    () => {
      setCurrent((window as SchemeWindow).cmsColorScheme ? onScreen() : "system");
    },
  );
  const choose = (choice: Choice) => {
    const keep = (window as SchemeWindow).cmsColorScheme;
    if (!keep) return;
    keep(choice);
    setCurrent(choice);
  };
  return (
    <div id={props.id} class={["ledger-scheme", props.class]} role="group" aria-label={props.label}>
      <For each={CHOICES}>
        {(choice) => (
          <button type="button" class="ledger-scheme-choice" data-choice={choice.value} aria-pressed={current() === choice.value ? "true" : "false"} aria-label={choice.label} title={choice.label} onClick={() => choose(choice.value)}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <Switch>
                <Match when={choice.value === "system"}>
                  <circle cx="12" cy="12" r="8" />
                  <path d="M12 4a8 8 0 0 0 0 16Z" fill="currentColor" />
                </Match>
                <Match when={choice.value === "light"}>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </Match>
                <Match when={choice.value === "dark"}>
                  <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
                </Match>
              </Switch>
            </svg>
          </button>
        )}
      </For>
    </div>
  );
}
