import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";
import { Icon } from "../../icons/Icon";
import { settings } from "../../settings";

const DESCRIPTION = "We use AI to summarize the data, charts, and analysis we have on USAFacts";
const QUESTION = "Where do my tax dollars go?";

function Mark(props: { image?: ImageAsset }) {
  return (
    <Show
      when={props.image?.url}
      fallback={
        <Icon name="ai" class="uf-pcm-icon" />
      }
    >
      <Image asset={props.image} alt="" class="uf-pcm-image" />
    </Show>
  );
}

/**
 * The entry to the AI chat ("Ask the data"), with its question ready to send. Drawn and inert (QUIET-3): the chat isn't
 * called, so the question can't be changed or sent. The aside variant is the narrow one for a sidebar.
 */
export default function PCMEntry(props: { variant?: string; title?: string; description?: string; image?: ImageAsset; question?: string; id?: string }) {
  const aside = () => props.variant === "aside";
  return (
    <Show when={settings.pcmEntry()}>
      <div id={props.id} class="uf-pcm" data-variant={aside() ? "aside" : "default"}>
        <div class="uf-pcm-text">
          <div class="uf-pcm-head">
            <span class="uf-pcm-mark">
              <Mark image={props.image} />
            </span>
            <span class="uf-pcm-title" data-cms-edit={editable("title")}>
              {props.title || "Ask the data"}
            </span>
            <span class="uf-pcm-beta">Beta</span>
          </div>
          <Show when={!aside()}>
            <p class="uf-pcm-description" data-cms-edit={editable("description")}>
              {props.description || DESCRIPTION}
            </p>
          </Show>
        </div>
        <div class="uf-pcm-ask">
          <textarea class="uf-pcm-question" rows="3" readonly aria-label={props.title || "Ask the data"}>
            {props.question || QUESTION}
          </textarea>
          <button type="button" class="uf-pcm-send" aria-disabled="true" title="The chat is off in this demo">
            <Icon name="arrow-right-full" />
            <span class="uf-visually-hidden">Ask (the chat is off in this demo)</span>
          </button>
        </div>
        <Show when={aside()}>
          <p class="uf-pcm-description" data-cms-edit={editable("description")}>
            {props.description || DESCRIPTION}
          </p>
        </Show>
      </div>
    </Show>
  );
}
