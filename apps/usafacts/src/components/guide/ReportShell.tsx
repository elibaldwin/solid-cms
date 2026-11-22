import { editable } from "@cms/solid/edit";
import { Image } from "@cms/solid/image";
import { imageOf } from "./anchor";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

/**
 * A report (SHELL-5): its banner, the title and the line under it on a white panel over the report's image (its
 * phone image below md, when it has one), then its blocks.
 */
export default function ReportShell(props: { fields: Record<string, unknown>; children: JSX.Element }) {
  const text = (name: string) => (typeof props.fields[name] === "string" ? (props.fields[name] as string) : undefined);
  const image = () => imageOf(props.fields.image);
  const phone = () => imageOf(props.fields.mobileImage);
  return (
    <article class="uf-report">
      <header class="uf-report-banner">
        <Image class={phone() ? "uf-report-image uf-report-image-wide" : "uf-report-image"} asset={image()} alt="" loading="eager" />
        <Image class="uf-report-image uf-report-image-phone" asset={phone()} alt="" loading="eager" />
        <div class="uf-grid">
          <div class="uf-report-panel">
            <h1 class="uf-report-title" data-cms-edit={editable("title")}>
              {text("title")}
            </h1>
            <Show when={text("description")}>
              <p class="uf-report-description" data-cms-edit={editable("description")}>
                {text("description")}
              </p>
            </Show>
          </div>
        </div>
      </header>
      {props.children}
    </article>
  );
}
