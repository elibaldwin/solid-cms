import { Field, Input, NumberInput, SegmentedControl } from "@cms/ui";
import { Show } from "solid-js";
import type { AssetScope } from "../content/assets/AssetBrowser";
import { AssetPicker } from "../content/assets/AssetPicker";
import type { FieldContext } from "./FieldInput";

interface ImageValue {
  asset?: string;
  url?: string;
  alt?: string;
  width?: number;
  height?: number;
}

/**
 * An image from the library, or from an address on another host (MEDIA-1). Either way: its alt text, and a preview.
 * With `file`, any file the field accepts, from the library or an address, with neither (MEDIA-4).
 */
export function ImageInput(props: { context: FieldContext; label: string; file?: boolean; accept?: string | undefined; scope?: AssetScope | undefined; value: ImageValue | undefined; onChange: (value: ImageValue | undefined) => void }) {
  // Which kind it is, from the value itself: an address, even one not typed yet, or else the library.
  const kind = () => (props.value && "url" in props.value ? "url" : "library");
  const value = () => props.value ?? {};
  const update = (changes: Partial<ImageValue>) => {
    const next = { ...value(), ...changes };
    for (const key of Object.keys(next) as (keyof ImageValue)[]) if (next[key] === undefined || (next[key] === "" && key !== "url")) delete next[key];
    props.onChange(Object.keys(next).length > 0 ? next : undefined);
  };
  // Choosing the other kind clears the first: an image is one or the other.
  const choose = (next: "library" | "url") => {
    if (next === "library") update({ url: undefined, width: undefined, height: undefined });
    else update({ asset: undefined, url: value().url ?? "" });
  };
  return (
    <div class="cms-image-input">
      <SegmentedControl
        size="sm"
        fill
        label={`${props.label} source`}
        value={kind()}
        onChange={choose}
        options={[
          { value: "library", label: "Library" },
          { value: "url", label: "From a URL" },
        ]}
      />
      <Show
        when={kind() === "url"}
        fallback={<AssetPicker api={props.context.api} label={`${props.label} from the library`} value={value().asset} accept={props.file ? props.accept : (props.accept ?? "image/*")} scope={props.scope} onChange={(asset) => update({ asset: asset ?? undefined })} />}
      >
        <Field label="Address" help={props.file ? "Use a file hosted on another site." : "Use an image hosted on another site."}>
          <Input type="url" placeholder="https://" value={value().url ?? ""} onInput={(event) => update({ url: event.currentTarget.value.trim() })} />
        </Field>
        <Show when={!props.file}>
          <div class="cms-image-size">
            <Field label="Width">
              <NumberInput value={value().width} onChange={(width) => update({ width: width ?? undefined })} />
            </Field>
            <Field label="Height">
              <NumberInput value={value().height} onChange={(height) => update({ height: height ?? undefined })} />
            </Field>
          </div>
          <Show when={value().url}>{(url) => <img class="cms-image-preview" src={url()} alt="" />}</Show>
        </Show>
      </Show>
      <Show when={!props.file}>
        <Field label="Alt text" help="Describe the image for people who can't see it. Leave blank to use the alt text from the asset library.">
          <Input value={value().alt ?? ""} onInput={(event) => update({ alt: event.currentTarget.value || undefined })} />
        </Field>
      </Show>
    </div>
  );
}
