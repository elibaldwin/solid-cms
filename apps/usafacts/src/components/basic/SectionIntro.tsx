import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

const BACKGROUNDS = new Set(["Background 1", "Background 2", "Background 3"]);

/** A number from a page's address, so "Automatic" picks the same background for a page every time. */
const hashed = (text: string) => [...text].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7);

/**
 * A report section's opening (HOME-1): what it's about, its title and summary on a dark band, and its picture. Its
 * title is one of the headings the jump-to menu lists. "Automatic" picks one of the three backgrounds from the title.
 */
export default function SectionIntro(props: { preHeading?: string; title?: string; description?: string; image?: ImageAsset; backgroundBannerConfig?: string; id?: string; class?: string }) {
  const background = () => (BACKGROUNDS.has(props.backgroundBannerConfig ?? "") ? props.backgroundBannerConfig!.slice(-1) : String((hashed(props.title ?? "") % 3) + 1));
  return (
    <section id={props.id} class={["uf-section-intro", props.class]} data-background={background()}>
      {/* As live (section-intro.tsx): the ground is a layer behind the content, not the section's own. */}
      <span class="uf-section-intro-ground" aria-hidden="true" />
      <LayoutGrid>
        <div class="uf-section-intro-inner">
          <div class="uf-section-intro-text">
            <p class="uf-section-intro-pre body-sm" data-cms-edit={editable("preHeading")}>
              {props.preHeading}
            </p>
            <h2 class="uf-section-intro-title display-2" data-jump-to="" data-cms-edit={editable("title")}>
              {props.title}
            </h2>
            <Show when={props.description?.trim()}>
              <p class="uf-section-intro-description body-lg" data-cms-edit={editable("description")}>
                {props.description}
              </p>
            </Show>
          </div>
          <Image class="uf-section-intro-image" asset={props.image} alt="" sizes="(min-width: 64rem) 19rem, 11.5rem" />
        </div>
      </LayoutGrid>
    </section>
  );
}
