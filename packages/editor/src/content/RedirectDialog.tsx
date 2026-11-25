import { Button, Callout, Dialog, Field, Input } from "@cms/ui";
import { Show, createEffect, createSignal } from "solid-js";
import type { EditorApi, RedirectRow } from "../api";
import { useEnv } from "../shell/env";

/** How a redirect is given back by Undo: to the page it followed, or to its address. */
export const redirectTarget = (row: RedirectRow): string | { page: string } => (row.page ? { page: row.page.id } : (row.url ?? row.to ?? ""));

/** Takes a redirect away and says so, with a way to put it back. `after` runs once the list has changed, either way. */
export async function removeRedirect(api: Pick<EditorApi, "removeRedirect" | "addRedirect">, toast: { show(toast: { title: string; description?: string; tone?: "danger" | "success"; action?: { label: string; name?: string; onSelect: () => void } }): void } | undefined, row: RedirectRow, after: () => void) {
  const result = await api.removeRedirect(row.path);
  if (!result.ok) {
    toast?.show({ title: "Couldn't remove the redirect", description: result.issues.map((issue) => issue.message).join(" "), tone: "danger" });
    return;
  }
  after();
  toast?.show({
    title: "Redirect removed",
    description: `${row.path} no longer leads anywhere.`,
    action: {
      label: "Undo",
      name: "Undo the removal",
      onSelect: () =>
        void api.addRedirect(row.path, redirectTarget(row)).then((back) => {
          if (!back.ok) toast?.show({ title: "Couldn't restore the redirect", description: back.issues.map((issue) => issue.message).join(" "), tone: "danger" });
          after();
        }),
    },
  });
}

/** Adds a redirect (REDIR-2): from a path on this site to a page's address or another address, or, given `page`, to that page. */
export function AddRedirectDialog(props: { open: boolean; page?: { id: string; label: string } | undefined; onClose: () => void; onAdded: (redirect: RedirectRow) => void }) {
  const env = useEnv();
  const [from, setFrom] = createSignal("");
  const [to, setTo] = createSignal("");
  const [problem, setProblem] = createSignal<string>();
  const [busy, setBusy] = createSignal(false);
  createEffect(
    () => props.open,
    (open) => {
      if (!open) return;
      setFrom("");
      setTo("");
      setProblem(undefined);
    },
  );
  const add = async () => {
    setBusy(true);
    const result = await env.api.addRedirect(from(), props.page ? { page: props.page.id } : to());
    setBusy(false);
    if (!result.ok) return setProblem(result.issues.map((issue) => issue.message).join(" "));
    props.onAdded(result.redirect);
    props.onClose();
  };
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title="Add a redirect"
      size="sm"
      description={props.page ? `Visitors who go to this address are sent to “${props.page.label}”.` : "Visitors who go to the first address are sent to the second."}
    >
      <form
        class="cms-fields"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <Field label="From" required help="A path on this site, such as /old-page.">
          <Input value={from()} placeholder="/old-page" autocomplete="off" onInput={(event) => setFrom(event.currentTarget.value)} />
        </Field>
        <Show when={!props.page}>
          <Field label="To" required help="A page's address, such as /about, or a full web address.">
            <Input value={to()} placeholder="/about" autocomplete="off" onInput={(event) => setTo(event.currentTarget.value)} />
          </Field>
        </Show>
        <Show when={problem()}>
          {(text) => (
            <Callout tone="danger" role="alert" title="Couldn't add the redirect">
              {text()}
            </Callout>
          )}
        </Show>
        <div class="cms-dialog-actions">
          <Button variant="ghost" onClick={() => props.onClose()}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={busy()} disabled={busy() || from().trim() === "" || (!props.page && to().trim() === "")}>
            Add redirect
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
