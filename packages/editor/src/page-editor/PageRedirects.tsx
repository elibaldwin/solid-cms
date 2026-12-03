import { Button, Section, Skeleton, useToast } from "@cms/ui";
import { Plus } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal } from "solid-js";
import { AddRedirectDialog, RemoveRedirectDialog, removeRedirect } from "../content/RedirectDialog";
import { madeByLabel } from "../content/RedirectList";
import { useEnv } from "../shell/env";
import type { RedirectRow } from "../api";

/** The other addresses that lead to this page, in its panel, with a way to add one there (REDIR-2). */
export function PageRedirects(props: { page: string; label: string }) {
  const env = useEnv();
  const toast = useToast();
  const [version, setVersion] = createSignal(0);
  const [adding, setAdding] = createSignal(false);
  const [editing, setEditing] = createSignal<RedirectRow>();
  const [removing, setRemoving] = createSignal<RedirectRow>();
  const reload = () => setVersion((count) => count + 1);
  const list = createMemo(() => (version(), env.api.pageRedirects(props.page)));
  return (
    <Section title="Other addresses">
      <div class="cms-inspector-fields">
        <Loading fallback={<Skeleton lines={2} />}>
        <ul class="cms-rows" aria-label="Addresses that lead here">
          <For each={list().rows} fallback={<li class="cms-muted">No other address leads to this page.</li>}>
            {(row) => (
              <li>
                <span class="cms-rows-grow">
                  <span class="cms-mono">{row.path}</span> <span class="cms-muted">· {madeByLabel(row)}</span>
                </span>
                <Show when={list().canChange}>
                  <Button size="sm" variant="ghost" aria-label={`Edit the redirect from ${row.path}`} onClick={() => setEditing(row)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" aria-label={`Remove the redirect from ${row.path}`} onClick={() => setRemoving(row)}>
                    Remove
                  </Button>
                </Show>
              </li>
            )}
          </For>
        </ul>
        <Show when={list().canChange}>
          <Button size="sm" icon={Plus} onClick={() => setAdding(true)}>
            Add an address
          </Button>
        </Show>
        </Loading>
      </div>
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
        page={{ id: props.page, label: props.label }}
        editing={editing()}
        onClose={() => setEditing(undefined)}
        onAdded={(row) => {
          toast?.show({ title: "Redirect saved", description: `${row.path} now leads to ${row.to ?? row.url ?? ""}.`, tone: "success" });
          reload();
        }}
      />
      <AddRedirectDialog
        open={adding()}
        page={{ id: props.page, label: props.label }}
        onClose={() => setAdding(false)}
        onAdded={(row) => {
          toast?.show({ title: "Redirect added", description: `${row.path} now leads to this page.`, tone: "success" });
          reload();
        }}
      />
    </Section>
  );
}
