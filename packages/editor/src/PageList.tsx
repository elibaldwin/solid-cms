import { Button, EmptyState, Icon, IconButton, Input, Menu, Select, Skeleton, useToast } from "@cms/ui";
import { Copy, Ellipsis, FileText, Plus, Search, Trash2 } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal, createStore } from "solid-js";
import type { PageSummary } from "./api";
import { PageHeader } from "./AppShell";
import { useEnv } from "./env";
import { typeLabel } from "./labels";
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

/** Every page, in the order of their addresses so that a section's pages sit under it, to filter, open, make, copy and delete. */
export function PageList() {
  const env = useEnv();
  const toast = useToast();
  const [filter, setFilter] = createStore({ search: "", type: ALL, version: 0 });
  const [creating, setCreating] = createSignal(false);
  const [deleting, setDeleting] = createSignal<PageSummary | null>(null);
  const pages = createMemo(async () => {
    void filter.version;
    return (await env.api.listPages()).sort((a, b) => byTree(a.path, b.path));
  });
  const shown = () => {
    const wanted = filter.search.trim().toLowerCase();
    return pages().filter((page) => (filter.type === ALL || page.type === filter.type) && (wanted === "" || page.title.toLowerCase().includes(wanted) || page.path.toLowerCase().includes(wanted)));
  };
  const paths = () => new Set(pages().map((page) => page.path));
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
            setFilter((draft) => void (draft.search = search));
          }}
        />
        <Show when={types().length > 1}>
          <Select
            aria-label="Page type"
            value={filter.type}
            options={[{ value: ALL, label: "All types" }, ...types().map((type) => ({ value: type, label: typeLabel(env.config, type) }))]}
            onChange={(event) => {
              const type = event.currentTarget.value;
              setFilter((draft) => void (draft.type = type));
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
                <th scope="col">Type</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span class="cms-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <For
                each={shown()}
                fallback={
                  <tr>
                    <td colspan="5">
                      <EmptyState icon={FileText} title={pages().length === 0 ? "No pages yet" : "No pages match"} description={pages().length === 0 ? "Make the first one with New page." : "Try another search or type."} />
                    </td>
                  </tr>
                }
              >
                {(page) => (
                  <tr data-depth={depthOf(page.path, paths())}>
                    <td>
                      {/* A page under another page is set in from it, so the list reads as the site's tree. */}
                      <a class="cms-table-primary cms-page-title" style={{ "--cms-depth": String(depthOf(page.path, paths())) }} {...env.router.link(`${env.basePath}/pages/${encodeURIComponent(page.id)}`)}>
                        {page.title || "Untitled"}
                      </a>
                    </td>
                    <td class="cms-mono cms-muted">{page.path}</td>
                    <td class="cms-muted">{typeLabel(env.config, page.type)}</td>
                    <td>
                      <PublicationBadge published={page.published} draft={page.draft} />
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
              {shown().length === pages().length ? `${pages().length} pages` : `${shown().length} of ${pages().length} pages`}
            </span>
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
