import { editable } from "@cms/solid/edit";
import { createSignal, createUniqueId, Show } from "solid-js";
import { Icon } from "../../icons/Icon";
import { Panel } from "../../shared/Panel";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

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

export function Envelope(props: { class?: string; name?: "envelope" | "envelope-20" }) {
  return <Icon name={props.name ?? "envelope-20"} class={props.class} />;
}

/** The large letter the asks lead with. */
export function Letter(props: { class?: string }) {
  return <Icon name="letter-80" class={["uf-nl-letter", props.class]} />;
}

export function Arrow(props: { class?: string }) {
  return <Icon name="arrow-right-full" class={["uf-nl-arrow", props.class]} />;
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
        <input class={props.look === "raised" ? "body-lg" : "body-sm"} type="email" name="email" required autocomplete="email" placeholder="Email" aria-label="Email" />
        <button type="submit" class="uf-signup-submit" aria-label="Sign up for newsletter">
          <Arrow />
        </button>
      </form>
      <p class="uf-signup-off body-sm" role="status">
        {sent() ? "Sign-up is off in this demo. Nothing was sent." : ""}
      </p>
    </div>
  );
}

/**
 * The sign-up form where no script runs, the header's and the footer's (QUIET-3): drawn as the live one, and its arrow
 * opens a note that sign-up is off here. Nothing is sent: the form has no address to send to.
 */
export function InertSignUp(props: { id: string; look?: "plain" | "raised" }) {
  const note = () => `${props.id}-off`;
  return (
    <div class="uf-signup" data-look={props.look ?? "plain"}>
      <form class="uf-signup-form" method="dialog" id={props.id}>
        <input class={props.look === "raised" ? "body-lg" : "body-sm"} type="email" name="email" autocomplete="email" placeholder="Email" aria-label="Email" />
        <button type="button" class="uf-signup-submit" aria-label="Sign up for newsletter" command="show-popover" commandfor={note()}>
          <Arrow />
        </button>
      </form>
      <p class="uf-signup-note body-md" id={note()} popover="auto" role="status">
        Sign-up is off in this demo. Nothing was sent.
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
        <Title class="uf-nl-title headlines-md md:display-4" shown={props.title} badge />
        <Line class="uf-nl-description body-sm md:body-md" shown={props.description} />
      </div>
      <SignUp />
    </div>
  );
}

/** The aside: the same ask, narrow, for the column beside an article's text. */
export function AsideView(props: { title: Shown; description: Shown; id?: string; class?: string; spaced?: boolean }) {
  return (
    <aside id={props.id} class={["uf-nl-aside", { "uf-nl-aside-spaced": props.spaced }, props.class]}>
      <div class="uf-nl-text">
        <Title class="uf-nl-title headlines-md" shown={props.title} badge />
        <Line class="uf-nl-description body-sm" shown={props.description} />
      </div>
      <SignUp />
    </aside>
  );
}

/** One line that opens the ask in the side panel (from the bottom on a phone), as the header's subscribe does. */
export function CollapsedView(props: { look: "clear" | "fill"; grey?: boolean; toggle: Shown; title: Shown; description: Shown; disclaimer?: string; id?: string; class?: string }) {
  const own = createUniqueId();
  const sheet = () => `${props.id ?? own}-sheet`;
  return (
    <div id={props.id} class={["uf-nl-collapsed", props.class]}>
      <button type="button" class="uf-nl-trigger body-bold-lg" data-look={props.look} data-grey={props.grey ? "" : undefined} aria-haspopup="dialog" command="show-modal" commandfor={sheet()}>
        <span class="uf-nl-trigger-row">
          <Icon name="letter-40" class="uf-nl-trigger-icon" />
          <span class="uf-nl-trigger-text">
            <span data-cms-edit={edit(props.toggle)}>{props.toggle.text}</span>{" "}
            <span class="uf-nl-trigger-arrow">
              <Arrow />
            </span>
          </span>
        </span>
      </button>
      <Panel id={sheet()} side="right" fit class="uf-subscribe-sheet uf-nl-panel" label={props.title.text || "Newsletter signup"}>
        <div class="uf-subscribe-body">
          <Icon name="letter-80" class="uf-subscribe-letter" />
          <Show when={props.title.text}>
            <h3 class="uf-subscribe-title display-2" data-cms-edit={edit(props.title)}>
              {props.title.text}
            </h3>
          </Show>
          <Show when={props.description.text}>
            <p class="uf-subscribe-text uf-nl-panel-text body-lg" data-cms-edit={edit(props.description)}>
              {props.description.text}
            </p>
          </Show>
          <Show when={props.disclaimer}>
            <p class="uf-nl-panel-text body-lg" data-cms-edit={editable("subscribeDisclaimer")}>
              {props.disclaimer}
            </p>
          </Show>
        </div>
        <div class="uf-subscribe-form">
          <SignUp look="raised" />
        </div>
      </Panel>
    </div>
  );
}

/** The highlight: the large letter, a large title and its line, and the form beside them from lg up. */
/**
 * The highlighted ask, as live's (inline-newsletter-highlight.tsx): the letter, the title and the form, and from lg up
 * the swoosh behind them at the bottom right, with room under them for it (unless `hideGraphShape`).
 */
export function HighlightView(props: { title: Shown; description: Shown; topSpacing?: boolean; bottomSpacing?: boolean; hideGraphShape?: boolean; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-nl-highlight", props.class]} data-top={props.topSpacing === false ? undefined : ""} data-bottom={props.bottomSpacing === false ? undefined : ""}>
      <div class="uf-nl-highlight-inner" data-swoosh={props.hideGraphShape ? undefined : ""}>
        <Show when={!props.hideGraphShape}>
          <Icon name="newsletter-swoosh" class="uf-nl-swoosh" />
        </Show>
        <Letter />
        <div class="uf-nl-highlight-body">
          <div class="uf-nl-text">
            <Title class="uf-nl-highlight-title display-2" shown={props.title} />
            <Line class="uf-nl-highlight-description body-lg" shown={props.description} />
          </div>
          <SignUp look="raised" />
        </div>
      </div>
    </div>
  );
}

/**
 * A basic page's short ask, in the page's column as live's: the letter, then the words and the form, side by side from
 * md, all in one row from lg.
 */
export function ShortView(props: { title: Shown; description: Shown; topHairline?: boolean; bottomHairline?: boolean; bottomPadding?: boolean; id?: string; class?: string }) {
  return (
    <section
      id={props.id}
      class={["uf-nl-short", props.class]}
      data-top-hairline={props.topHairline ? "" : undefined}
      data-bottom-hairline={props.bottomHairline ? "" : undefined}
      data-padded={props.bottomPadding === false ? undefined : ""}
    >
      <Letter class="uf-nl-short-letter" />
      <div class="uf-nl-short-body">
        <div class="uf-nl-text uf-nl-short-text">
          <Title class="uf-nl-basic-title display-4" shown={props.title} />
          <Line class="uf-nl-description body-sm" shown={props.description} />
        </div>
        <div class="uf-nl-short-form">
          <SignUp />
        </div>
      </div>
    </section>
  );
}

/** The basic ask: the letter, the title and its line, and the form, between optional hairlines. */
export function BasicView(props: { title: Shown; description: Shown; topHairline?: boolean; bottomHairline?: boolean; bottomPadding?: boolean; id?: string; class?: string }) {
  return (
    <LayoutGrid
      as="section"
      id={props.id}
      class={["uf-nl-basic-band", props.class]}
      gridClass={["uf-nl-basic", { "uf-nl-basic-top-hairline": props.topHairline, "uf-nl-basic-bottom-hairline": props.bottomHairline, "uf-nl-basic-padded": props.bottomPadding !== false }]}
    >
      <Letter class="uf-nl-basic-letter" />
      <div class="uf-nl-text uf-nl-basic-text">
        <Title class="uf-nl-basic-title display-4" shown={props.title} />
        <Line class="uf-nl-description body-sm" shown={props.description} />
      </div>
      <div class="uf-nl-basic-form">
        <SignUp />
      </div>
    </LayoutGrid>
  );
}
