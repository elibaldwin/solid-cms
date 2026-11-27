import { isEditing } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

/**
 * An A/B test: the control is drawn, and the variant never is (QUIET-3). The editor shows the variant too, under a note,
 * so its blocks can still be edited.
 */
export default function ABTestWrapper(props: { control?: JSX.Element; variant?: JSX.Element; featureFlag?: string; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-ab-test", props.class]}>
      {props.control}
      <Show when={isEditing()}>
        <div class="uf-ab-variant">
          <p class="uf-note body-sm">The variant{props.featureFlag ? ` of ${props.featureFlag}` : ""} isn't shown: A/B tests are off in this demo.</p>
          {props.variant}
        </div>
      </Show>
    </div>
  );
}
