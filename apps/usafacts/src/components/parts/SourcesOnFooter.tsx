import { editable, isEditing } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";

interface Agency {
  logo?: ImageAsset | { asset?: ImageAsset };
  name?: string;
  builderSourceNames?: { sourceName?: string }[];
}

const SHOWN = 2;
const DEFAULT_DESCRIPTION = "All of the data on the page was sourced directly from government agencies. The analysis and final review was performed by USAFacts. Findings were summarized with the help of AI.";

/** An image as a nested field gives it, `{ asset }`, or the asset itself. */
const logoOf = (value: Agency["logo"]): ImageAsset | undefined => {
  const asset = value && "asset" in value ? value.asset : (value as ImageAsset | undefined);
  return asset?.url ? asset : undefined;
};

/** "A", "A and B", or "A and 3 others", as the live site lists an agency's sources. */
export function sourcesText(names: string[]): string | undefined {
  if (names.length === 0) return undefined;
  if (names.length <= 2) return names.join(" and ");
  return `${names[0]} and ${names.length - 1} others`;
}

function Row(props: { agency: Agency; index: number }) {
  const names = () => (props.agency.builderSourceNames ?? []).map((source) => source?.sourceName?.trim() ?? "").filter(Boolean);
  return (
    <li class="uf-sources-footer-agency">
      <div class="uf-sources-footer-text">
        <h3 class="uf-sources-footer-name" data-cms-edit={editable(`agencies.${props.index}.name`)}>
          {props.agency.name}
        </h3>
        <Show when={sourcesText(names())}>{(text) => <p class="uf-sources-footer-sources">{text()}</p>}</Show>
      </div>
      <Show
        when={logoOf(props.agency.logo)}
        fallback={
          <span class="uf-sources-footer-book" aria-hidden="true">
            <svg viewBox="0 0 32 32">
              <path d="M6 6.5h8a2 2 0 0 1 2 2V26a2 2 0 0 0-2-2H6zM26 6.5h-8a2 2 0 0 0-2 2V26a2 2 0 0 1 2-2h8z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" />
            </svg>
          </span>
        }
      >
        {(logo) => <Image class="uf-sources-footer-logo" asset={logo()} alt={`${props.agency.name ?? ""} logo`} sizes="7.5rem" />}
      </Show>
    </li>
  );
}

/**
 * "Page sources and methodology" at the foot of a page: what the sources are, then each agency with its sources and
 * logo. The first two show, and See all opens the rest in place, with no script.
 */
export default function SourcesOnFooter(props: { agencies?: Agency[]; description?: string; id?: string; class?: string }) {
  const agencies = () => (props.agencies ?? []).filter((agency) => agency?.name?.trim());
  return (
    <Show when={agencies().length > 0}>
      <section id={props.id} class={["uf-sources-footer uf-layout", props.class]} aria-label="Sources and methodology">
        <div class="uf-layout-grid">
          <div class="uf-sources-footer-inner">
            <h2 class="uf-sources-footer-title">Page sources and methodology</h2>
            <p class="uf-sources-footer-description" data-cms-edit={editable("description")}>
              {props.description?.trim() || DEFAULT_DESCRIPTION}
            </p>
            <ul class="uf-sources-footer-list">
              <For each={agencies().slice(0, SHOWN)}>{(agency, index) => <Row agency={agency} index={index()} />}</For>
            </ul>
            <Show when={agencies().length > SHOWN}>
              <details class="uf-sources-footer-more" open={isEditing() || undefined}>
                <summary class="uf-btn" data-look="outline-on-grey">
                  See all
                </summary>
                <ul class="uf-sources-footer-list">
                  <For each={agencies().slice(SHOWN)}>{(agency, index) => <Row agency={agency} index={index() + SHOWN} />}</For>
                </ul>
              </details>
            </Show>
          </div>
        </div>
      </section>
    </Show>
  );
}
