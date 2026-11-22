import { Button, EmptyState, Icon, IconButton, Input, Menu, Select, Skeleton, fullText, useToast } from "@cms/ui";
import { ChevronLeft, ChevronRight, Copy, Ellipsis, FileText, Plus, Search, Trash2 } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal, createStore } from "solid-js";
import type { PageSummary } from "../api";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { typeLabel } from "../shell/labels";
import { DeletePageDialog, NewPageDialog } from "./PageDialogs";
import { PublicationBadge } from "./Status";

const ALL = "";

/** How many of the listed pages a page sits under: "/blog/hello" is one level in if "/blog" is a page. The home page is nobody's parent. */
export function depthOf(path: string, paths: ReadonlySet<string>): number {
  const parts = path.split("/").filter(Boolean);
  let depth = 0;
  for (let length = 1; length < parts.length; length++) if (paths.has(`/${parts.slice(0, length).join("/")}`)) depth += 1;
  return depth;
}

/** Orders addresses as a tree: a page comes right before the pages under it, whatever else begins with the same letters. */
export function byTree(a: string, b: string): number {
  const [left, right] = [a.split("/"), b.split("/")];
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    const order = left[index]!.localeCompare(right[index]!);
    if (order !== 0) return order;
  }
  return left.length - right.length;
}

/** How many pages the list shows at a time: a site of 37k pages lists in pages of these (SCALE-3). */
export const PAGE_LIST_SIZE = 100;

/**
 * One page of the list: the pages that match a search and type, those of page `page` among them, and how far each
 * is set in. The tree's addresses are gathered once for all the rows, never once a row.
 */
export function listWindow(pages: readonly PageSummary[], filter: { search: string; type: string }, page: number) {
  const wanted = filter.search.trim().toLowerCase();
  const matching = pages.filter((each) => (filter.type === ALL || each.type === filter.type) && (wanted === "" || each.title.toLowerCase().includes(wanted) || each.path.toLowerCase().includes(wanted)));
  const paths = new Set(pages.map((each) => each.path));
  const last = Math.max(1, Math.ceil(matching.length / PAGE_LIST_SIZE));
  const current = Math.min(Math.max(1, page), last);
  const rows = matching.slice((current - 1) * PAGE_LIST_SIZE, current * PAGE_LIST_SIZE).map((each) => ({ page: each, depth: depthOf(each.path, paths) }));
  return { rows, matching: matching.length, page: current, last };
}

/** Every page, in the order of their addresses so that a section's pages sit under it, to filter, open, make, copy and delete. */
export function PageList() {
  const env = useEnv();
  const toast = useToast();
  const [filter, setFilter] = createStore({ search: "", type: ALL, version: 0, page: 1 });
  const [creating, setCreating] = createSignal(false);
  const [deleting, setDeleting] = createSignal<PageSummary | null>(null);
  const pages = createMemo(async () => {
    void filter.version;
    return (await env.api.listPages()).sort((a, b) => byTree(a.path, b.path));
  });
  const shown = createMemo(() => listWindow(pages(), filter, filter.page));
  const reload = () => setFilter((draft) => void (draft.version += 1));
  const duplicate = async (page: PageSummary) => {
    const made = await env.api.duplicateEntry(page.id);
    if (made.ok) {
      toast?.show({ title: `Copied “${page.title || "Untitled"}”`, description: "The copy is a draft with an address of its own.", tone: "success" });
      reload();
    } else toast?.show({ title: "Not copied", description: made.issues.map((issue) => issue.message).join("; "), tone: "danger" });
  };
  const types = () => [...env.config.pages.keys()];

  return (
    <div class="cms-page">
      <PageHeader title="Pages" description="Every page of the site. Open one to edit it on the canvas.">
        <Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>
          New page
        </Button>
      </PageHeader>
      <div class="cms-list-tools">
        <Input
          type="search"
          aria-label="Search pages"
          placeholder="Search by title or address"
          leading={<Icon icon={Search} size="sm" />}
          onInput={(event) => {
            const search = event.currentTarget.value;
            setFilter((draft) => {
              draft.search = search;
              draft.page = 1;
            });
          }}
        />
        <Show when={types().length > 1}>
          <Select
            aria-label="Page type"
            value={filter.type}
            options={[{ value: ALL, label: "All types" }, ...types().map((type) => ({ value: type, label: typeLabel(env.config, type) }))]}
            onChange={(event) => {
              const type = event.currentTarget.value;
              setFilter((draft) => {
                draft.type = type;
                draft.page = 1;
              });
            }}
          />
        </Show>
      </div>
      <div class="cms-table-wrap">
        <Loading
          fallback={
            <div class="cms-table-loading">
              <Skeleton lines={6} />
            </div>
          }
        >
          <table class="cms-table">
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Address</th>
                <th scope="col" class="cms-table-narrow">
                  Type
                </th>
                <th scope="col" class="cms-table-status">
                  Status
                </th>
                <th scope="col" class="cms-table-actions">
                  <span class="cms-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <For
                each={shown().rows}
                fallback={
                  <tr>
                    <td colspan="5">
                      <EmptyState icon={FileText} title={pages().length === 0 ? "No pages yet" : "No pages match"} description={pages().length === 0 ? "Make the first one with New page." : "Try a different search or page type."} />
                    </td>
                  </tr>
                }
              >
                {({ page, depth }) => (
                  <tr data-depth={depth}>
                    <td>
                      {/* A page under another page is set in from it, so the list reads as the site's tree. */}
                      <a class="cms-table-primary cms-page-title cms-truncate" ref={fullText()} style={{ "--cms-depth": String(depth) }} {...env.router.link(`${env.basePath}/pages/${encodeURIComponent(page.id)}`)}>
                        {page.title || "Untitled"}
                      </a>
                    </td>
                    <td class="cms-mono cms-muted">
                      <span class="cms-truncate" ref={fullText()}>
                        {page.path}
                      </span>
                    </td>
                    <td class="cms-muted">
                      <span class="cms-truncate" ref={fullText()}>
                        {typeLabel(env.config, page.type)}
                      </span>
                    </td>
                    <td>
                      <PublicationBadge published={page.published} draft={page.draft} scheduled={page.scheduled} />
                    </td>
                    <td class="cms-table-actions">
                      <Menu
                        label={`Actions for ${page.title || "Untitled"}`}
                        placement="bottom-end"
                        items={[
                          { label: "Duplicate", icon: Copy, onSelect: () => void duplicate(page) },
                          { separator: true },
                          { label: "Delete…", icon: Trash2, danger: true, onSelect: () => setDeleting(page) },
                        ]}
                        trigger={(trigger) => <IconButton icon={Ellipsis} size="sm" label={`Actions for ${page.title || "Untitled"}`} {...trigger} />}
                      />
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <div class="cms-pager">
            <span role="status" class="cms-muted">
              {shown().matching === pages().length ? `${pages().length} pages` : `${shown().matching} of ${pages().length} pages`}
            </span>
            <Show when={shown().last > 1}>
              <span class="cms-muted">
                Page {shown().page} of {shown().last}
              </span>
              <Button size="sm" icon={ChevronLeft} disabled={shown().page === 1} onClick={() => setFilter((draft) => void (draft.page = shown().page - 1))}>
                Previous
              </Button>
              <Button size="sm" iconEnd={ChevronRight} disabled={shown().page === shown().last} onClick={() => setFilter((draft) => void (draft.page = shown().page + 1))}>
                Next
              </Button>
            </Show>
          </div>
        </Loading>
      </div>
      <NewPageDialog open={creating()} onClose={() => setCreating(false)} />
      <DeletePageDialog
        page={deleting()}
        onClose={() => setDeleting(null)}
        onDeleted={() => {
          toast?.show({ title: "Page deleted" });
          setDeleting(null);
          reload();
        }}
      />
    </div>
  );
}
