import { isEditing, useSelected } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

/**
 * An A/B test: the control is drawn, and the variant never is (QUIET-3). The editor's preview draws what the page draws
 * (SAME-3); the variant shows, under a note, only while a block inside it is selected, so its blocks can still be edited.
 */
export default function ABTestWrapper(props: { control?: JSX.Element; variant?: JSX.Element; featureFlag?: string; id?: string; class?: string }) {
  let variant: HTMLDivElement | undefined;
  const selected = useSelected(() => variant);
  return (
    <div id={props.id} class={["uf-ab-test", props.class]}>
      {props.control}
      <Show when={isEditing()}>
        <div ref={variant} class="uf-ab-variant" hidden={!selected() || undefined}>
          <p class="uf-note body-sm">The variant{props.featureFlag ? ` of ${props.featureFlag}` : ""} isn't shown: A/B tests are off in this demo.</p>
          {props.variant}
        </div>
      </Show>
    </div>
  );
}
