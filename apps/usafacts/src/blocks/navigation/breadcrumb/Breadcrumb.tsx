import { editable } from "@cms/solid/edit";
import { For, Show } from "solid-js";
import { Icon } from "../../../icons/Icon";
import { publicHref } from "../../../shared/links";
import { BreadcrumbLd } from "../../../head/ld";

interface Crumb {
  title?: string;
  url?: string;
}

/**
 * A trail of links to the pages above this one (HOME-1), in the eyebrow style, parted by a slash or a dot: Home when
 * asked, the pages the block lists, and this page's own name unless it is hidden. Clicks aren't tracked (QUIET-2).
 */
export default function Breadcrumb(props: { currentPage?: string; hideHomePage?: boolean; hideCurrentPage?: boolean; separatorType?: string; breadcrumbPages?: Crumb[]; id?: string; class?: string }) {
  const pages = () => (props.breadcrumbPages ?? []).filter((page): page is Required<Crumb> => Boolean(page.title && page.url));
  const crumbs = () => [...(props.hideHomePage === false ? [{ title: "Home", url: "/" }] : []), ...pages()];
  const current = () => (props.hideCurrentPage === false ? props.currentPage?.trim() : undefined);
  const Separator = () => (
    <Show
      when={props.separatorType === "dot"}
      fallback={<span class="uf-crumb-mark" data-shape="slash" aria-hidden="true" />}
    >
      <Icon name="dot" class="uf-crumb-mark" />
    </Show>
  );
  return (
    <nav id={props.id} class={["uf-breadcrumb", props.class]} aria-label="Breadcrumb" data-separator={props.separatorType === "dot" ? "dot" : "line"}>
      <ol>
        <For each={crumbs()}>
          {(crumb, index) => (
            <li class="eyebrow">
              <a href={publicHref(crumb.url)}>{crumb.title}</a>
              <Show when={index() < crumbs().length - 1 || current()}>
                <Separator />
              </Show>
            </li>
          )}
        </For>
        <Show when={current()}>
          <li class="eyebrow" aria-current="page" data-cms-edit={editable("currentPage")}>
            {current()}
          </li>
        </Show>
      </ol>
      <BreadcrumbLd trail={pages()} current={props.currentPage?.trim() ? { title: props.currentPage.trim() } : undefined} />
    </nav>
  );
}
