import { Image, type ImageAsset } from "@cms/solid/image";
import { createUniqueId, For, Show } from "solid-js";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { Icon } from "../../icons/Icon";
import { Panel } from "../../shared/Panel";
import { htmlDoc } from "../../shared/html-doc";
import { publicHref, withScheme } from "../../shared/links";
import { part } from "../../measuring/fidelity";
import { GridItem } from "../../blocks/layout/grid-item/GridItem";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

/** An article's own sources, as it stores them: no references (SHELL-4). */
interface InlineSource {
  agencyName?: string;
  agencyLogo?: ImageAsset | { asset?: ImageAsset };
  sourceName?: string;
  datasetName?: string;
  url?: string;
}

interface Agency {
  name: string;
  url?: string;
  logo?: ImageAsset;
  sources: string[];
}

interface Dataset {
  dataset?: { name?: string; lastRetrieved?: string; agency?: { name?: string; url?: string; image?: ImageAsset | { asset?: ImageAsset } }; source?: { name?: string } };
}

/** An image as a nested field gives it, `{ asset }`, or the asset itself. */
const logoOf = (value: InlineSource["agencyLogo"]): ImageAsset | undefined => {
  const asset = value && "asset" in value ? value.asset : (value as ImageAsset | undefined);
  return asset && typeof asset === "object" && asset.url ? asset : undefined;
};

/**
 * Each agency once, with its sources: from an answer page's datasets, by agency; or an article's own list, by agency
 * and address together, as the live site groups them (footer-sources-utils.ts), so one agency at two addresses is two rows.
 */
function agenciesOf(datasets: unknown, sources: unknown): Agency[] {
  const byAgency = new Map<string, { name: string; url?: string; logo?: ImageAsset; sources: Set<string> }>();
  const add = (key: string, name: string | undefined, url: string | undefined, logo: ImageAsset | undefined, source: string | undefined) => {
    if (!name) return;
    const found = byAgency.get(key) ?? { name, url, logo, sources: new Set<string>() };
    found.logo ??= logo;
    if (source) found.sources.add(source);
    byAgency.set(key, found);
  };
  for (const entry of Array.isArray(datasets) ? (datasets as Dataset[]) : []) add(entry?.dataset?.agency?.name ?? "", entry?.dataset?.agency?.name, entry?.dataset?.agency?.url, logoOf(entry?.dataset?.agency?.image), entry?.dataset?.source?.name ?? entry?.dataset?.name);
  for (const entry of Array.isArray(sources) ? (sources as InlineSource[]) : []) add(`${entry?.agencyName ?? ""}::${entry?.url ?? ""}`, entry?.agencyName, entry?.url, logoOf(entry?.agencyLogo), entry?.sourceName);
  return [...byAgency.values()].map((each) => ({ name: each.name, url: each.url, logo: each.logo, sources: [...each.sources] }));
}

/** An agency's sources in a line: one, two joined by "and", or the first and how many others. */
export const sourcesLine = (sources: readonly string[]) => (sources.length <= 2 ? sources.join(" and ") : `${sources[0]} and ${sources.length - 1} others`);

const AI_NOTE = [
  "USAFacts content starts with a person. Our human analysts conduct data analysis, identify findings, and write them up. We use AI-generated and reviewed software code to enable presentations of data variations and updates based on the team’s original text.",
  "For analyses that cover many states or regions, a team member writes the main text, provides it as a template to AI, and AI generates variations using the pre-analyzed data our team prepared. Because the AI receives specific, pre-selected data points rather than raw data, it isn’t drawing its own conclusions — it’s describing what our analysts already found. For example, AI takes the written template and, based on the data, inputs the correct state or region name and adjusts the descriptions to reflect the data of that state or region.",
  "When the data updates, our team confirms the analysis is still correct and our AI tools ensure the grammar and descriptions are updated as appropriate. This may include things like changing the word “decreased” to “increased”.",
  "All content is reviewed by USAFacts for accuracy and relevance before publication. Once the content is published, any revisions are conducted by USAFacts analysts using AI only as described in this policy.",
];

/**
 * A note in a panel from the right (sources-on-footer-methodology.tsx): the methodology, the approach to AI. Its badge,
 * its title and its text, opened from its link.
 */
function Disclosure(props: { title: string; paragraphs?: readonly string[]; html?: string; badge: "methodology-48" | "ai" }) {
  const id = `uf-note-${createUniqueId()}`;
  return (
    <>
      <button type="button" class="uf-sources-disclosure body-sm" command="show-modal" commandfor={id} aria-haspopup="dialog">
        <span>{props.title}</span>
        <Icon name="arrow-right-inline" />
      </button>
      <Panel id={id} side="right" fit class="uf-note-sheet" labelledby={`${id}-title`}>
        <div class="uf-note-body">
          <Icon name={props.badge} class={props.badge === "ai" ? "uf-note-badge uf-note-badge-ai" : "uf-note-badge"} />
          <div class="uf-note-text">
            <h4 id={`${id}-title`} class="display-3">{props.title}</h4>
            <div class="uf-sources-disclosure-body body-md uf-rich-text" data-html={props.html?.trim() ? "" : undefined}>
              <Show when={htmlDoc(props.html, { keepLines: true })} fallback={<For each={props.paragraphs}>{(paragraph) => <p>{paragraph}</p>}</For>}>
                {(doc) => <RichText doc={doc() as unknown as RichTextValue} />}
              </Show>
            </div>
          </div>
        </div>
      </Panel>
    </>
  );
}

function AgencyItem(props: { agency: Agency }) {
  const content = () => (
    <>
      <div class="uf-agency-text">
        <h3 class="display-3">{props.agency.name}</h3>
        <Show when={props.agency.sources.length > 0}>
          <p class="body-lg">{sourcesLine(props.agency.sources)}</p>
        </Show>
      </div>
      <Show
        when={props.agency.logo}
        fallback={
          <span class="uf-agency-logo uf-agency-logo-empty" aria-hidden="true">
            <Icon name="book-32" />
          </span>
        }
      >
        {(logo) => <Image asset={logo()} alt={`${props.agency.name} logo`} class="uf-agency-logo" sizes="7.5rem" />}
      </Show>
    </>
  );
  return (
    <li>
      <Show when={props.agency.url} fallback={<div class="uf-agency">{content()}</div>}>
        {(url) => (
          <a class="uf-agency" href={publicHref(withScheme(url()))} rel="noopener noreferrer">
            {content()}
          </a>
        )}
      </Show>
    </li>
  );
}

/**
 * "Methodology" and "Page sources" under a page, in a grey band of their own (SHELL-2, SHELL-4), as the live site
 * draws them: each agency once, with its sources in a line, its logo or a book in its place; the first two, and See all
 * for the rest. An answer page's agencies come from its datasets; an article's from its own list, without the
 * methodology and the paragraph about agencies (`brief`).
 */
export default function PageSources(props: { datasets?: unknown; sources?: unknown; methodology?: string; ai?: boolean; brief?: boolean; wide?: boolean }) {
  const agencies = () => agenciesOf(props.datasets, props.sources);
  const notes = () => Boolean(props.methodology?.trim()) || Boolean(props.ai);
  return (
    <Show when={agencies().length > 0 || !props.brief}>
      <LayoutGrid class="uf-sources-band">
        <GridItem as="section" class="uf-page-sources" desktop={{ col: props.wide ? "4 / 10" : "3 / 11" }} aria-label="Sources" {...part("sources")}>
          <Show when={!props.brief}>
            <div class="uf-sources-part">
              <h2 class="display-3">Methodology</h2>
              <p class="uf-sources-description body-lg">USAFacts standardizes data, in areas such as time and demographics, to make it easier to understand and compare.</p>
              <Show when={props.methodology?.trim()}>{(text) => <Disclosure title="Methodology for this page" html={text()} badge="methodology-48" />}</Show>
              <Show when={props.ai}>
                <Disclosure title="Our approach to AI for this analysis" paragraphs={AI_NOTE} badge="ai" />
              </Show>
            </div>
          </Show>
          <Show when={agencies().length > 0}>
            <div class="uf-sources-part" data-after-notes={!props.brief && notes() ? "" : undefined}>
              <h2 class="display-3">Page sources</h2>
              <Show when={!props.brief}>
                <p class="uf-sources-description body-lg">
                  USAFacts endeavors to share the most up-to-date information available. We sourced the data on this page directly from government agencies; however, the intervals at which agencies publish
                  updated data vary.
                </p>
              </Show>
              <div class="uf-agency-list">
                <ul>
                  <For each={agencies().slice(0, 2)}>{(agency) => <AgencyItem agency={agency} />}</For>
                </ul>
                <Show when={agencies().length > 2}>
                  <details class="uf-agency-more">
                    <summary class="uf-btn" data-look="outline-on-grey">
                      See all
                    </summary>
                    <ul>
                      <For each={agencies().slice(2)}>{(agency) => <AgencyItem agency={agency} />}</For>
                    </ul>
                  </details>
                </Show>
              </div>
            </div>
          </Show>
        </GridItem>
      </LayoutGrid>
    </Show>
  );
}
