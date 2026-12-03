import { Button, DataTable, EmptyState, Icon, Input, Pager, Skeleton, fullText, useToast, type TableColumn } from "@cms/ui";
import { Plus, Search, Signpost } from "@cms/ui/icons";
import { Loading, Show, createMemo, createSignal } from "solid-js";
import type { RedirectQuery, RedirectRow } from "../api";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { useListAddress } from "./listAddress";
import { AddRedirectDialog, RemoveRedirectDialog, removeRedirect } from "./RedirectDialog";

/** Who or what made a redirect, as the list says it. */
export const madeByLabel = (row: Pick<RedirectRow, "madeBy" | "createdBy">) => (row.madeBy === "move" ? "Page moved" : row.madeBy === "import" ? "From a file" : (row.createdBy ?? "Someone"));

const SORTS = ["path", "to", "madeBy", "createdAt"] as const;
type RedirectSort = (typeof SORTS)[number];
const REDIRECT_PAGE_SIZE = 50;

/** Every redirect, to search, add and remove (REDIR-2): searched, sorted and paged by the server like the other lists (TABLE-3). */
export function RedirectList() {
  const env = useEnv();
  const toast = useToast();
  const address = useListAddress({ name: "$redirects", here: () => `${env.basePath}/redirects`, defaultSize: REDIRECT_PAGE_SIZE, sortable: (field) => (SORTS as readonly string[]).includes(field) });
  const [version, setVersion] = createSignal(0);
  const [adding, setAdding] = createSignal(false);
  const [editing, setEditing] = createSignal<RedirectRow>();
  const [removing, setRemoving] = createSignal<RedirectRow>();
  const reload = () => setVersion((count) => count + 1);
  // Server function arguments travel as JSON, which has no undefined: optional keys are left out.
  const list = createMemo(() => {
    void version();
    const view = address.view();
    const query: RedirectQuery = {
      ...(view.search.trim() ? { search: view.search.trim() } : {}),
      ...(view.sort ? { sort: { field: view.sort.field as RedirectSort, direction: view.sort.direction } } : {}),
      page: view.page,
      pageSize: address.size(),
    };
    return env.api.listRedirects(query);
  });
  const pageUrl = (id: string) => `${env.basePath}/pages/${encodeURIComponent(id)}`;
  const searched = () => address.view().search.trim() !== "";
  const columns: TableColumn<RedirectRow>[] = [
    {
      id: "path",
      header: "From",
      sortable: true,
      fill: true,
      cellClass: "cms-mono",
      cell: (row) => (
        <span class="cms-truncate" ref={fullText()}>
          {row.path}
        </span>
      ),
    },
    {
      id: "to",
      header: "To",
      sortable: true,
      fill: true,
      cell: (row) => (
        <span class="cms-truncate" ref={fullText()}>
          <Show when={row.page} fallback={<span class="cms-mono">{row.url}</span>}>
            {(page) => (
              <>
                <a class="cms-table-primary" {...env.router.link(pageUrl(page().id))}>
                  {page().label}
                </a>{" "}
                <span class="cms-muted cms-mono">{row.to ?? "(not published, so this leads nowhere)"}</span>
              </>
            )}
          </Show>
        </span>
      ),
    },
    { id: "madeBy", header: "Added by", sortable: true, cellClass: "cms-muted", cell: (row) => madeByLabel(row) },
    {
      id: "$actions",
      header: "Actions",
      hidden: true,
      fixed: true,
      cell: (row) => (
        <Show when={list().canChange}>
          <div class="cms-row-actions">
            <Button size="sm" variant="ghost" aria-label={`Edit the redirect from ${row.path}`} onClick={() => setEditing(row)}>
              Edit
            </Button>
            <Button size="sm" variant="ghost" aria-label={`Remove the redirect from ${row.path}`} onClick={() => setRemoving(row)}>
              Remove
            </Button>
          </div>
        </Show>
      ),
    },
  ];
  return (
    <div class="cms-page" data-list="">
      <PageHeader title="Redirects" description="Addresses that send visitors to another page or site. A published page at the same address always comes first.">
        <Loading>
          <Show when={list().canChange}>
            <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
              Add redirect
            </Button>
          </Show>
        </Loading>
      </PageHeader>
      <div class="cms-list-tools">
        <Input
          type="search"
          aria-label="Search redirects"
          placeholder="Search by address"
          leading={<Icon icon={Search} size="sm" />}
          value={address.view().search}
          onInput={(event) => address.search(event.currentTarget.value)}
          onBlur={address.endTyping}
        />
      </div>
      <Loading
        fallback={
          <div class="cms-table-wrap">
            <div class="cms-table-loading">
              <Skeleton lines={4} />
            </div>
          </div>
        }
      >
        <DataTable
          label="Redirects"
          layoutKey="redirects"
          columns={columns}
          rows={list().rows}
          rowKey={(row) => row.path}
          sort={address.view().sort ? { column: address.view().sort!.field, direction: address.view().sort!.direction } : { column: "path", direction: "asc" }}
          onSort={address.sortBy}
          widths={address.widths()}
          onResize={address.resize}
          empty={
            <EmptyState
              icon={Signpost}
              title={searched() ? "No redirects match" : "No redirects yet"}
              description={searched() ? "Try a different address." : "A page that moves leaves one at its old address. To send an old address somewhere, add one."}
            />
          }
          footer={<Pager page={address.view().page} size={address.size()} total={list().total ?? list().rows.length} onPage={address.page} onSize={address.setSize} />}
        />
      </Loading>
      <RemoveRedirectDialog
        row={removing()}
        onConfirm={(row) => {
          setRemoving(undefined);
          void removeRedirect(env.api, toast, row, reload);
        }}
        onClose={() => setRemoving(undefined)}
      />
      <AddRedirectDialog
        open={editing() !== undefined}
        editing={editing()}
        onClose={() => setEditing(undefined)}
        onAdded={(row) => {
          toast?.show({ title: "Redirect saved", description: `${row.path} now leads to ${row.to ?? row.url ?? ""}.`, tone: "success" });
          reload();
        }}
      />
      <AddRedirectDialog
        open={adding()}
        onClose={() => setAdding(false)}
        onAdded={(row) => {
          toast?.show({ title: "Redirect added", description: `${row.path} now leads to ${row.to ?? row.url ?? ""}.`, tone: "success" });
          reload();
        }}
      />
    </div>
  );
}
