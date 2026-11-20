import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show, createSignal } from "solid-js";

/** Photos in a grid; one opens large in a lightbox, with the others a key press away. */
export default function Gallery(props: { heading?: string; photos: ImageAsset[]; class?: string; id?: string }) {
  const [open, setOpen] = createSignal(0);
  let dialog: HTMLDialogElement | undefined;
  const photos = () => props.photos ?? [];
  const show = (index: number) => {
    setOpen((index + photos().length) % photos().length);
    if (!dialog?.open) dialog?.showModal();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") show(open() + 1);
    if (event.key === "ArrowLeft") show(open() - 1);
  };
  return (
    <section id={props.id} class={["salt-gallery", props.class]} aria-label={props.heading || "Photos"}>
      <Show when={props.heading}>
        <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      <ul class="salt-gallery-grid">
        <For each={photos()}>
          {(photo, index) => (
            <li>
              <button type="button" class="salt-gallery-thumb" aria-label={`Open photo ${index() + 1} of ${photos().length}: ${photo.alt ?? ""}`} onClick={() => show(index())}>
                <Image asset={photo} ratio="4:3" sizes="(min-width: 1080px) 18rem, 50vw" />
              </button>
            </li>
          )}
        </For>
      </ul>
      <dialog ref={dialog} class="salt-lightbox" aria-label="Photo" onKeyDown={onKey} onClick={(event) => event.target === dialog && dialog.close()}>
        <Show when={photos()[open()]}>
          {(photo) => (
            <figure>
              <Image asset={photo()} sizes="90vw" />
              <figcaption>
                {photo().alt} <span class="salt-muted">{open() + 1} of {photos().length}</span>
              </figcaption>
            </figure>
          )}
        </Show>
        <div class="salt-lightbox-controls">
          <button type="button" class="salt-button salt-button-quiet" onClick={() => show(open() - 1)}>
            Previous
          </button>
          <button type="button" class="salt-button salt-button-quiet" onClick={() => show(open() + 1)}>
            Next
          </button>
          <button type="button" class="salt-button" onClick={() => dialog?.close()}>
            Close
          </button>
        </div>
      </dialog>
    </section>
  );
}
