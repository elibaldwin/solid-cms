import { Button, EmptyState, Icon, Input, Skeleton, fullText, useToast } from "@cms/ui";
import { Plus, Search, Signpost } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal } from "solid-js";
import type { RedirectRow } from "../api";
import { PageHeader } from "../shell/AppShell";
import { useEnv } from "../shell/env";
import { AddRedirectDialog, removeRedirect } from "./RedirectDialog";

/** Who or what made a redirect, as the list says it. */
export const madeByLabel = (row: Pick<RedirectRow, "madeBy" | "createdBy">) => (row.madeBy === "move" ? "Page moved" : row.madeBy === "import" ? "From a file" : (row.createdBy ?? "Someone"));

/** Every redirect, to search, add and remove (REDIR-2). */
export function RedirectList() {
  const env = useEnv();
  const toast = useToast();
  const [search, setSearch] = createSignal("");
  const [version, setVersion] = createSignal(0);
  const [adding, setAdding] = createSignal(false);
  const [editing, setEditing] = createSignal<RedirectRow>();
  const reload = () => setVersion((count) => count + 1);
  const list = createMemo(() => (version(), env.api.listRedirects()));
  // Searched here: the list is short, and a search that waits on the server would hold back the typing.
  const rows = createMemo(() => {
    const wanted = search().trim().toLowerCase();
    return wanted === "" ? list().rows : list().rows.filter((row) => [row.path, row.to ?? "", row.url ?? "", row.page?.label ?? ""].some((text) => text.toLowerCase().includes(wanted)));
  });
  const pageUrl = (id: string) => `${env.basePath}/pages/${encodeURIComponent(id)}`;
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
        <Input type="search" aria-label="Search redirects" placeholder="Search by address" leading={<Icon icon={Search} size="sm" />} onInput={(event) => setSearch(event.currentTarget.value)} />
      </div>
      <div class="cms-table-wrap">
        <Loading fallback={<Skeleton lines={4} />}>
          <table class="cms-table" data-fit="">
            <thead>
              <tr>
                <th scope="col" data-fill="">
                  From
                </th>
                <th scope="col" data-fill="">
                  To
                </th>
                <th scope="col" data-fit="">
                  Added by
                </th>
                <th scope="col" data-fit="">
                  <span class="cms-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <For
                each={rows()}
                fallback={
                  <tr>
                    <td colspan={4}>
                      <EmptyState
                        icon={Signpost}
                        title={search().trim() ? "No redirects match" : "No redirects yet"}
                        description={search().trim() ? "Try a different address." : "A page that moves leaves one at its old address. To send an old address somewhere, add one."}
                      />
                    </td>
                  </tr>
                }
              >
                {(row) => (
                  <tr>
                    <td data-fill="" class="cms-mono">
                      <span class="cms-truncate" ref={fullText()}>
                        {row.path}
                      </span>
                    </td>
                    <td data-fill="">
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
                    </td>
                    <td data-fit="" class="cms-muted">
                      {madeByLabel(row)}
                    </td>
                    <td data-fit="">
                      <Show when={list().canChange}>
                        <div class="cms-row-actions">
                          <Button size="sm" variant="ghost" aria-label={`Edit the redirect from ${row.path}`} onClick={() => setEditing(row)}>
                            Edit
                          </Button>
                          <Button size="sm" variant="ghost" aria-label={`Remove the redirect from ${row.path}`} onClick={() => void removeRedirect(env.api, toast, row, reload)}>
                            Remove
                          </Button>
                        </div>
                      </Show>
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </Loading>
      </div>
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
