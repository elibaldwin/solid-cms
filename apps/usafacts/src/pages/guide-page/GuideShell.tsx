import { editable } from "@cms/solid/edit";
import { Image } from "@cms/solid/image";
import type { JSX } from "@solidjs/web";
import { createMemo, For, Show } from "solid-js";
import { firstWord, imageOf, sectionAnchor } from "../../shared/anchor";
import GuidesList, { type GuideLink } from "../shared/GuidesList";
import { publicHref } from "../../shared/links";
import { BreadcrumbLd } from "../../head/ld";
import { Icon } from "../../icons/Icon";
import { part } from "../../measuring/fidelity";
import { GridItem } from "../../blocks/layout/grid-item/GridItem";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

interface Block {
  id: string;
  type: string;
  anchor?: string;
  props?: Record<string, unknown>;
  slots?: Record<string, Block[]>;
}

interface Category {
  name?: string;
  url?: string;
}

/** The guide's sections, in order, wherever they are in its blocks: what "Jump to" lists. */
const sectionsOf = (blocks: readonly Block[]): { anchor: string; title: string }[] =>
  blocks.flatMap((block) => {
    const title = typeof block.props?.title === "string" ? block.props.title : undefined;
    const anchor = block.type === "GuideSectionWrapper" ? sectionAnchor(block.anchor, title) : undefined;
    return [...(anchor && title ? [{ anchor, title }] : []), ...Object.values(block.slots ?? {}).flatMap(sectionsOf)];
  });

/** A guide's address as its related guides store it: a path, perhaps with the site's host or a closing slash. */
const pathOf = (url: string | undefined) => url?.trim().replace(/^https?:\/\/(www\.)?usafacts\.org/, "").replace(/\/+$/, "") || undefined;

/**
 * A guide page (SHELL-5): its header on its card image, with the trail, the line above the title and the title; the
 * intro with "Jump to" its sections; its blocks; and the related guides, from the page type's query. A related guide
 * is stored as its address, so it is found among the guides the query read. "Jump to" is a list that opens in place,
 * with no script.
 */
export default function GuideShell(props: { fields: Record<string, unknown>; queries?: Readonly<Record<string, unknown>>; blocks?: readonly Block[]; children: JSX.Element }) {
  const text = (name: string) => (typeof props.fields[name] === "string" ? (props.fields[name] as string) : undefined);
  const trail = createMemo(() =>
    [props.fields.category as Category | undefined, props.fields.secondaryCategory as Category | undefined].flatMap((category) => (category?.name && category.url ? [{ title: firstWord(category.name)!, url: category.url }] : [])),
  );
  const sections = createMemo(() => sectionsOf(props.blocks ?? []));
  const related = createMemo(() => {
    const guides = ((props.queries?.guides as { items?: GuideLink[] } | undefined)?.items ?? []);
    const stored = (Array.isArray(props.fields.relatedGuides) ? props.fields.relatedGuides : []) as { url?: string; guide?: GuideLink }[];
    return stored.flatMap((entry) => {
      if (entry?.guide?.path) return [entry.guide];
      const path = pathOf(entry?.url);
      const found = path ? guides.find((guide) => pathOf(guide.path) === path) : undefined;
      return found ? [found] : [];
    });
  });
  return (
    <article class="uf-guide">
      <header class="uf-guide-header" {...part("banner")}>
        <Image class="uf-guide-header-image" asset={imageOf(props.fields.cardImage)} alt="" loading="eager" />
        <LayoutGrid class="uf-guide-header-grid">
          <GridItem class="uf-guide-header-card" desktop={{ col: "3 / 11" }}>
            <Show when={trail().length > 0}>
              <nav class="uf-trail" data-separator="dot" aria-label="Breadcrumb">
                <ol class="eyebrow">
                  <For each={trail()}>
                    {(link, index) => (
                      <li>
                        <Show when={index() > 0}>
                          <Icon name="dot" class="uf-trail-dot" />
                        </Show>
                        <a href={publicHref(link.url)}>{link.title}</a>
                      </li>
                    )}
                  </For>
                </ol>
                <BreadcrumbLd trail={trail()} current={{ title: text("title") ?? "" }} />
              </nav>
            </Show>
            <Show when={text("preTitle")}>
              <p class="uf-guide-pretitle display-3" data-cms-edit={editable("preTitle")}>
                {text("preTitle")}
              </p>
            </Show>
            <h1 class="uf-guide-title display-1" data-cms-edit={editable("title")}>
              {text("title")}
            </h1>
          </GridItem>
        </LayoutGrid>
      </header>
      <LayoutGrid class="uf-guide-body">
        <GridItem class="uf-guide-intro" desktop={{ col: "3 / 11" }}>
          <h2 class="display-2">Intro</h2>
          <p class="uf-guide-description body-lg" data-cms-edit={editable("description")}>
            {text("description")}
          </p>
          <Show when={sections().length > 0}>
            <details class="uf-jump">
              <summary>
                Jump to
                <Icon name="arrow-down-16" class="uf-jump-caret" />
              </summary>
              <ul>
                <For each={sections()}>
                  {(section) => (
                    <li>
                      <a class="body-sm" href={`#${section.anchor}`}>{section.title}</a>
                    </li>
                  )}
                </For>
              </ul>
            </details>
          </Show>
        </GridItem>
        <GridItem class="uf-guide-sections" desktop={{ col: "3 / 11" }}>
          {props.children}
        </GridItem>
      </LayoutGrid>
      <Show when={related().length > 0}>
        <LayoutGrid class="uf-guide-related">
          <GridItem desktop={{ col: "3 / 11" }}>
            <GuidesList heading="Explore other guides" guides={related()} mark={part("parent-guides")} />
          </GridItem>
        </LayoutGrid>
      </Show>
    </article>
  );
}
