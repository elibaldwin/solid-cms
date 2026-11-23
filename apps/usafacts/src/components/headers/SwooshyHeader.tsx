import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";
import { SignUp } from "../newsletter/newsletter";

/**
 * A sign-up page's header: its icon, a large magenta title and its line, centred from md up, and the sign-up form under
 * them. An island, for the form (QUIET-3): submitting says sign-up is off in this demo and sends nothing.
 */
export default function SwooshyHeader(props: { title?: string; subheading?: string; icon?: ImageAsset; showSubscribeForm?: boolean; id?: string; class?: string }) {
  return (
    <header id={props.id} class={["uf-swooshy uf-layout", props.class]}>
      <div class="uf-layout-grid">
        <div class="uf-swooshy-text">
          <Show when={props.icon?.url}>
            <Image class="uf-swooshy-icon" asset={props.icon} alt="" sizes="6.875rem" loading="eager" />
          </Show>
          <h1 class="uf-swooshy-title" data-cms-edit={editable("title")}>
            {props.title}
          </h1>
          <Show when={props.subheading?.trim()}>
            <p class="uf-swooshy-subheading" data-cms-edit={editable("subheading")}>
              {props.subheading}
            </p>
          </Show>
        </div>
        <Show when={props.showSubscribeForm !== false}>
          <div class="uf-swooshy-form">
            <SignUp look="raised" />
          </div>
        </Show>
      </div>
    </header>
  );
}
