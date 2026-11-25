import type { JSX } from "@solidjs/web";
import { createMemo, Show } from "solid-js";
import AppearsIn from "./AppearsIn";
import PageSources from "./PageSources";
import { ShellContext, type PageLink, type Shell } from "./shell";
import { settings } from "../../settings";

/** A page's block as stored: its id, its component and the blocks in its slots. */
interface Block {
  id: string;
  type: string;
  slots?: Record<string, Block[]>;
}

/** The blocks that draw the page's title: the answer page's, and the explainer's two pickers. */
const TITLES = new Set(["GeoPickerTitle", "AgencyPickerTitle", "AnyPickerTitle"]);

/** Whether a title block is anywhere in the page's blocks. */
const hasTitle = (blocks: readonly Block[]): boolean => blocks.some((block) => TITLES.has(block.type) || Object.values(block.slots ?? {}).some(hasTitle));

type Datasets = { dataset?: { lastRetrieved?: string } }[] | undefined;

/** The page's own update date, else its newest dataset's. */
function updatedOf(fields: Record<string, unknown>): string | undefined {
  if (typeof fields.customUpdatedTimestamp === "string" && fields.customUpdatedTimestamp) return fields.customUpdatedTimestamp;
  const dates = ((fields.datasets as Datasets) ?? []).map((entry) => entry?.dataset?.lastRetrieved).filter((date): date is string => typeof date === "string" && !Number.isNaN(Date.parse(date)));
  return dates.sort((a, b) => Date.parse(b) - Date.parse(a))[0];
}

const link = (value: unknown): PageLink | undefined => {
  const entry = value as { name?: string; url?: string } | undefined;
  return entry?.name && entry.url ? { title: entry.name, url: entry.url } : undefined;
};

type Guides = { items?: { title?: string; shortTitle?: string; path?: string }[] } | undefined;

/**
 * An answer page (SHELL-2) or an explainer (SHELL-3): its blocks on one grid, the banner across it and the first update
 * status beside it from lg up, then the page's sources and the guides that include it. It follows the page as it is
 * edited.
 */
export default function AnswerShell(props: { fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>>; blocks?: readonly Block[]; explainer?: boolean; children: JSX.Element }) {
  const trail = createMemo(() => {
    const guide = settings.parentGuides() ? ((props.queries?.parents as Guides)?.items ?? []).find((each) => each.shortTitle && each.path) : undefined;
    return [link(props.fields.category), guide ? { title: guide.shortTitle!, url: guide.path! } : undefined].filter((each): each is PageLink => each !== undefined);
  });
  const shell: Shell = {
    get title() {
      return typeof props.fields.title === "string" ? props.fields.title : "";
    },
    get titleHtml() {
      return typeof props.fields.titleHtml === "string" ? props.fields.titleHtml : undefined;
    },
    get trail() {
      return trail();
    },
    get updated() {
      return updatedOf(props.fields);
    },
  };
  return (
    <ShellContext value={shell}>
      <article class="uf-answer" data-explainer={props.explainer ? "" : undefined}>
        <div class="uf-answer-grid">
          {/* A page with no title block still has its heading. */}
          <Show when={!hasTitle(props.blocks ?? [])}>
            <h1 class="uf-answer-title">{shell.title}</h1>
          </Show>
          {props.children}
          <Show when={settings.parentGuides()}>
            <AppearsIn guides={props.queries?.parents} />
          </Show>
        </div>
        <PageSources datasets={props.fields.datasets} methodology={typeof props.fields.methodology === "string" ? props.fields.methodology : undefined} ai={props.fields.hasLlmGeneratedContent === true} />
      </article>
    </ShellContext>
  );
}
