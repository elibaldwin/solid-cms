import { editable } from "@cms/solid/edit";
import { createSignal, Show } from "solid-js";

/** A newsletter's configuration, as the block's list reads it: what it says, in place of the block's own words. */
interface ListConfig {
  title?: string;
  description?: string;
}

/** The block's list: which newsletter, and its configuration as the projection read it. */
export type EmailList = unknown;

/** The configuration a block's list names, if any: a "custom" list keeps the block's own words, as on the live site. */
export function listOf(emailList: EmailList): ListConfig | undefined {
  const list = emailList as { listKey?: string; reference?: ListConfig } | undefined;
  return list?.listKey === "custom" ? undefined : list?.reference;
}

/** The words shown, and whether they are the block's own prop, which is then typed into on the canvas (AUTHOR-1). */
export interface Shown {
  text: string;
  prop?: string;
}

/** The first of the list's words, the block's prop and the fallback that is set. */
export function shown(fromList: string | undefined, prop: string, own: string | undefined, fallback = ""): Shown {
  if (fromList) return { text: fromList };
  return { text: own || fallback, prop };
}

export const DEFAULT_TITLE = "Get weekly insights";
export const DEFAULT_DESCRIPTION = "Subscribe for data-driven insights. No spin, just the facts.";
export const DEFAULT_TOGGLE = "Subscribe for weekly, data-driven insights. No spin, just the facts.";
export const HIGHLIGHT_TITLE = "Our government is complex. Our data doesn’t have to be.";
export const HIGHLIGHT_DESCRIPTION = "Subscribe to our weekly newsletter to get data-backed answers to today’s most debated issues.";

export function Envelope(props: { class?: string }) {
  return (
    <svg class={props.class} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 6h18v12H3z M3 6l9 7 9-7" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" />
    </svg>
  );
}

/** The large letter the asks lead with. */
export function Letter(props: { class?: string }) {
  return (
    <svg class={["uf-nl-letter", props.class]} viewBox="0 0 80 80" aria-hidden="true">
      <path d="M10 30 40 10l30 20v40H10z M10 30l30 22 30-22" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" />
      <path d="M22 26h36M22 34h36M28 42h24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
    </svg>
  );
}

export function Arrow(props: { class?: string }) {
  return (
    <svg class={["uf-nl-arrow", props.class]} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

/**
 * The sign-up form (QUIET-3). Submitting says sign-up is off here and sends nothing: before its script runs, a
 * "dialog" form outside a dialog does nothing at all, so no request is made either way.
 */
export function SignUp(props: { look?: "plain" | "raised" }) {
  const [sent, setSent] = createSignal(false);
  return (
    <div class="uf-signup" data-look={props.look ?? "plain"}>
      <form
        class="uf-signup-form"
        method="dialog"
        onSubmit={(event) => {
          event.preventDefault();
          setSent(true);
        }}
      >
        <input type="email" name="email" required autocomplete="email" placeholder="Email" aria-label="Email" />
        <button type="submit" class="uf-signup-submit" aria-label="Sign up for newsletter">
          <Arrow />
        </button>
      </form>
      <p class="uf-signup-off" role="status">
        {sent() ? "Sign-up is off in this demo. Nothing was sent." : ""}
      </p>
    </div>
  );
}

const edit = (shown: Shown) => (shown.prop ? editable(shown.prop) : undefined);

/** A heading, its words in a span of their own so they are typed into without the envelope beside them. */
function Title(props: { class: string; shown: Shown; badge?: boolean }) {
  return (
    <h3 class={props.class}>
      <Show when={props.badge}>
        <span class="uf-nl-badge">
          <Envelope />
        </span>
      </Show>
      <span data-cms-edit={edit(props.shown)}>{props.shown.text}</span>
    </h3>
  );
}

function Line(props: { class: string; shown: Shown }) {
  return (
    <Show when={props.shown.text}>
      <p class={props.class} data-cms-edit={edit(props.shown)}>
        {props.shown.text}
      </p>
    </Show>
  );
}

/** The inline ask: a title with an envelope, a line under it, and the form beside them from md up. */
export function InlineView(props: { title: Shown; description: Shown; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-nl-inline", props.class]}>
      <div class="uf-nl-text">
        <Title class="uf-nl-title" shown={props.title} badge />
        <Line class="uf-nl-description" shown={props.description} />
      </div>
      <SignUp />
    </div>
  );
}

/** The aside: the same ask, narrow, for the column beside an article's text. */
export function AsideView(props: { title: Shown; description: Shown; id?: string; class?: string }) {
  return (
    <aside id={props.id} class={["uf-nl-aside", props.class]}>
      <div class="uf-nl-text">
        <Title class="uf-nl-title" shown={props.title} badge />
        <Line class="uf-nl-description" shown={props.description} />
      </div>
      <SignUp />
    </aside>
  );
}

/** One line that opens the ask in a sheet: from the right from md up, from the bottom on a phone. */
export function CollapsedView(props: { look: "clear" | "fill"; grey?: boolean; toggle: Shown; title: Shown; description: Shown; disclaimer?: string; id?: string; class?: string }) {
  let sheet: HTMLDialogElement | undefined;
  return (
    <div id={props.id} class={["uf-nl-collapsed", props.class]}>
      <button type="button" class="uf-nl-trigger" data-look={props.look} data-grey={props.grey ? "" : undefined} aria-haspopup="dialog" onClick={() => sheet?.showModal()}>
        <Envelope class="uf-nl-trigger-icon" />
        <span class="uf-nl-trigger-text" data-cms-edit={edit(props.toggle)}>
          {props.toggle.text}
        </span>
        <Arrow />
      </button>
      <dialog
        ref={(element) => {
          sheet = element;
        }}
        class="uf-nl-sheet"
        aria-label={props.title.text || "Newsletter signup"}
        onClick={(event) => {
          if (event.target === sheet) sheet.close();
        }}
      >
        <form method="dialog" class="uf-nl-close">
          <button type="submit" aria-label="Close">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 3l10 10M13 3 3 13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
            </svg>
          </button>
        </form>
        <Letter />
        <Show when={props.title.text}>
          <h3 class="uf-nl-sheet-title" data-cms-edit={edit(props.title)}>
            {props.title.text}
          </h3>
        </Show>
        <Show when={props.description.text}>
          <p class="uf-nl-sheet-text" data-cms-edit={edit(props.description)}>
            {props.description.text}
          </p>
        </Show>
        <Show when={props.disclaimer}>
          <p class="uf-nl-sheet-text" data-cms-edit={editable("subscribeDisclaimer")}>
            {props.disclaimer}
          </p>
        </Show>
        <SignUp look="raised" />
      </dialog>
    </div>
  );
}

/** The highlight: the large letter, a large title and its line, and the form beside them from lg up. */
export function HighlightView(props: { title: Shown; description: Shown; topSpacing?: boolean; bottomSpacing?: boolean; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-nl-highlight", props.class]} data-top={props.topSpacing === false ? undefined : ""} data-bottom={props.bottomSpacing === false ? undefined : ""}>
      <Letter />
      <div class="uf-nl-highlight-body">
        <div class="uf-nl-text">
          <Title class="uf-nl-highlight-title" shown={props.title} />
          <Line class="uf-nl-highlight-description" shown={props.description} />
        </div>
        <SignUp look="raised" />
      </div>
    </div>
  );
}

/** The basic ask: the letter, the title and its line, and the form, between optional hairlines. */
export function BasicView(props: { title: Shown; description: Shown; topHairline?: boolean; bottomHairline?: boolean; bottomPadding?: boolean; id?: string; class?: string }) {
  return (
    <section
      id={props.id}
      class={["uf-nl-basic", props.class]}
      data-top-hairline={props.topHairline ? "" : undefined}
      data-bottom-hairline={props.bottomHairline ? "" : undefined}
      data-padded={props.bottomPadding === false ? undefined : ""}
    >
      <Letter />
      <div class="uf-nl-text">
        <Title class="uf-nl-basic-title" shown={props.title} />
        <Line class="uf-nl-description" shown={props.description} />
      </div>
      <SignUp />
    </section>
  );
}
