import { Match, Switch } from "solid-js";
import { CollapsedView, DEFAULT_DESCRIPTION, DEFAULT_TITLE, DEFAULT_TOGGLE, HIGHLIGHT_DESCRIPTION, HIGHLIGHT_TITLE, HighlightView, ShortView, shown } from "./newsletter";

/** A basic page's ask (QUIET-3): tall as the highlight, short as the basic ask, or collapsed to one line. */
export default function BasicPageNewsletterAsk(props: {
  variant?: string;
  title?: string;
  description?: string;
  toggleText?: string;
  modalTitle?: string;
  modalDescription?: string;
  subscribeDisclaimer?: string;
  greyBackground?: boolean;
  topSpacing?: boolean;
  bottomSpacing?: boolean;
  hideGraphShape?: boolean;
  legacy?: unknown;
  topHairline?: boolean;
  bottomHairline?: boolean;
  bottomPadding?: boolean;
  id?: string;
  class?: string;
}) {
  return (
    <Switch
      fallback={
        <HighlightView
          id={props.id}
          class={props.class}
          title={shown(undefined, "title", props.title, HIGHLIGHT_TITLE)}
          description={shown(undefined, "description", props.description, HIGHLIGHT_DESCRIPTION)}
          topSpacing={props.topSpacing}
          // The one page that hides it keeps the choice in its Legacy prop, where the import put it.
          hideGraphShape={props.hideGraphShape || (props.legacy as { hideGraphShape?: unknown } | undefined)?.hideGraphShape === true}
          bottomSpacing={props.bottomSpacing}
        />
      }
    >
      <Match when={props.variant === "Short"}>
        <ShortView
          id={props.id}
          class={props.class}
          title={shown(undefined, "title", props.title, "Subscribe for weekly insights")}
          description={shown(undefined, "description", props.description, "Nonpartisan data delivered to your inbox.")}
          topHairline={props.topHairline}
          bottomHairline={props.bottomHairline}
          bottomPadding={props.bottomPadding}
        />
      </Match>
      <Match when={props.variant === "Collapsed"}>
        <CollapsedView
          id={props.id}
          class={props.class}
          look="fill"
          grey={props.greyBackground}
          toggle={shown(undefined, "toggleText", props.toggleText, DEFAULT_TOGGLE)}
          title={shown(undefined, "modalTitle", props.modalTitle, DEFAULT_TITLE)}
          description={shown(undefined, "modalDescription", props.modalDescription, DEFAULT_DESCRIPTION)}
          disclaimer={props.subscribeDisclaimer}
        />
      </Match>
    </Switch>
  );
}
