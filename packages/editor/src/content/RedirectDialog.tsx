import { Button, Callout, Dialog, Field, Input } from "@cms/ui";
import { Show, createEffect, createSignal } from "solid-js";
import type { EditorApi, RedirectRow } from "../api";
import { useEnv } from "../shell/env";
import { ConfirmDialog } from "./ConfirmDialog";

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

/** CONFIRM-2: asks before a redirect is removed, naming its address and where it leads. */
export function RemoveRedirectDialog(props: { row: RedirectRow | undefined; onConfirm: (row: RedirectRow) => void; onClose: () => void }) {
  const leads = (row: RedirectRow) => {
    if (!row.page) return `Visitors to ${row.path} are sent to ${row.url ?? row.to ?? ""}.`;
    return row.to ? `Visitors to ${row.path} are sent to “${row.page.label}” at ${row.to}.` : `It leads to “${row.page.label}”, which isn't published.`;
  };
  return (
    <ConfirmDialog open={props.row !== undefined} title={`Remove the redirect from ${props.row?.path ?? ""}?`} confirm="Remove redirect" onConfirm={() => props.row && props.onConfirm(props.row)} onClose={props.onClose}>
      <Show when={props.row}>
        {(row) => (
          <p>
            {leads(row())} Once it's removed, the address leads nowhere.
          </p>
        )}
      </Show>
    </ConfirmDialog>
  );
}

/** Where a redirect's form starts its To field: the page's address, or the address it leads to. */
const toText = (row: RedirectRow) => (row.page ? (row.to ?? "") : (row.url ?? row.to ?? ""));

/**
 * Adds a redirect (REDIR-2): from a path on this site to a page's address or another address, or, given `page`, to that
 * page. Given `editing`, changes that redirect instead, its fields filled in (REDIR-8).
 */
export function AddRedirectDialog(props: { open: boolean; page?: { id: string; label: string } | undefined; editing?: RedirectRow | undefined; onClose: () => void; onAdded: (redirect: RedirectRow) => void }) {
  const env = useEnv();
  const [from, setFrom] = createSignal("");
  const [to, setTo] = createSignal("");
  const [problem, setProblem] = createSignal<string>();
  const [busy, setBusy] = createSignal(false);
  createEffect(
    () => props.open,
    (open) => {
      if (!open) return;
      setFrom(props.editing?.path ?? "");
      setTo(props.editing ? toText(props.editing) : "");
      setProblem(undefined);
    },
  );
  const showTo = () => !props.page || Boolean(props.editing);
  // A redirect to a page keeps following the page while its To is left as it was, published or not.
  const target = (): string | { page: string } => {
    const row = props.editing;
    if (row) return row.page && to() === toText(row) ? { page: row.page.id } : to();
    return props.page ? { page: props.page.id } : to();
  };
  const add = async () => {
    setBusy(true);
    const result = props.editing ? await env.api.editRedirect(props.editing.path, from(), target()) : await env.api.addRedirect(from(), target());
    setBusy(false);
    if (!result.ok) return setProblem(result.issues.map((issue) => issue.message).join(" "));
    props.onAdded(result.redirect);
    props.onClose();
  };
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={props.editing ? "Edit redirect" : "Add a redirect"}
      size="sm"
      description={props.page && !props.editing ? `Visitors who go to this address are sent to “${props.page.label}”.` : "Visitors who go to the first address are sent to the second."}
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
        <Show when={showTo()}>
          <Field label="To" required help="A page's address, such as /about, or a full web address.">
            <Input value={to()} placeholder="/about" autocomplete="off" onInput={(event) => setTo(event.currentTarget.value)} />
          </Field>
        </Show>
        <Show when={problem()}>
          {(text) => (
            <Callout tone="danger" role="alert" title={props.editing ? "Couldn't save the redirect" : "Couldn't add the redirect"}>
              {text()}
            </Callout>
          )}
        </Show>
        <div class="cms-dialog-actions">
          <Button variant="ghost" onClick={() => props.onClose()}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={busy()} disabled={busy() || from().trim() === "" || (showTo() && to().trim() === "")}>
            {props.editing ? "Save" : "Add redirect"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
