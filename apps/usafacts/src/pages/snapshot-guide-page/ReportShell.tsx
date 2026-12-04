import { editable } from "@cms/solid/edit";
import { Image } from "@cms/solid/image";
import { imageOf } from "../../shared/anchor";
import { part } from "../../measuring/fidelity";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { GridItem } from "../../blocks/layout/grid-item/GridItem";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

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
      <header class="uf-report-banner" {...part("banner")}>
        <Image class={phone() ? "uf-report-image uf-report-image-wide" : "uf-report-image"} asset={image()} alt="" loading="eager" />
        <Image class="uf-report-image uf-report-image-phone" asset={phone()} alt="" loading="eager" />
        <LayoutGrid class="uf-report-grid">
          <GridItem class="uf-report-panel" desktop={{ col: "3 / 11" }}>
            <h1 class="uf-report-title display-1" data-cms-edit={editable("title")}>
              {text("title")}
            </h1>
            <Show when={text("description")}>
              <p class="uf-report-description body-lg" data-cms-edit={editable("description")}>
                {text("description")}
              </p>
            </Show>
          </GridItem>
        </LayoutGrid>
      </header>
      {props.children}
    </article>
  );
}
