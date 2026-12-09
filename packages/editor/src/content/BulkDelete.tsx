import { Button, Callout, Dialog, Input } from "@cms/ui";
import { For, Show, createEffect, createSignal } from "solid-js";
import type { BulkDeleteResult, EntryBrief } from "../api";
import { useEnv } from "../shell/env";
import { typeLabel, typeListLabel } from "../shell/labels";
import { WhereUsed } from "./UsageList";

/** How many are named in the warning before "and N more". */
const NAMED = 5;
export const BULK_DELETE_CONFIRM_ABOVE = 25;

/**
 * The warning before entries are deleted together, hard to pass by accident (BULK-2): how many and of which type, the
 * first few by name, how many are published and so leave the site, that it can't be undone. Its button is the
 * destructive kind, says the action and the count, and isn't the default: Enter and Escape cancel. Above the config's
 * threshold the count is typed to confirm. Afterwards it says what was deleted and what was left, with what uses it.
 */
export function BulkDeleteDialog(props: {
  ids: string[] | null;
  pages: boolean;
  /** Assets, which are deleted with their stored files (SEL-3). */
  assets?: boolean;
  /** How many of them the list doesn't show now (SEL-2). */
  hidden?: number;
  onClose: () => void;
  onDone: (left: string[]) => void;
}) {
  const env = useEnv();
  const [briefs, setBriefs] = createSignal<EntryBrief[] | null>(null);
  const [typed, setTyped] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [result, setResult] = createSignal<BulkDeleteResult | null>(null);
  createEffect(
    () => props.ids?.join(","),
    (key) => {
      setBriefs(null);
      setTyped("");
      setResult(null);
      if (key) void env.api.describeEntries(key.split(",")).then(setBriefs);
    },
  );
  const count = () => briefs()?.length ?? props.ids?.length ?? 0;
  // Pages are pages; entries of one type are called by it, "3 products".
  const noun = (n: number) => {
    if (props.pages) return n === 1 ? "page" : "pages";
    const types = [...new Set((briefs() ?? []).map((brief) => brief.type))];
    if (types.length !== 1) return n === 1 ? "entry" : "entries";
    return (n === 1 ? typeLabel(env.config, types[0]!) : typeListLabel(env.config, types[0]!)).toLowerCase();
  };
  const threshold = () => env.config.editor?.bulkDeleteConfirmAbove ?? BULK_DELETE_CONFIRM_ABOVE;
  const mustType = () => count() > threshold();
  const ready = () => briefs() !== null && !busy() && (!mustType() || typed().trim() === String(count()));
  // "12 pages: 10 answer pages and 2 article pages", or "3 products".
  const kinds = () => {
    const byType = new Map<string, number>();
    for (const brief of briefs() ?? []) byType.set(brief.type, (byType.get(brief.type) ?? 0) + 1);
    return [...byType].map(([type, n]) => `${n} ${(n === 1 ? typeLabel(env.config, type) : typeListLabel(env.config, type)).toLowerCase()}`);
  };
  const said = (parts: string[]) => (parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);
  const published = () => briefs()?.filter((brief) => brief.published).length ?? 0;
  const close = () => {
    const done = result();
    props.onClose();
    if (done) props.onDone([...done.kept, ...done.failed].map((each) => each.id));
  };
  const run = async () => {
    setBusy(true);
    setResult(await (props.assets ? env.api.deleteAssets(props.ids ?? []) : env.api.deleteEntries(props.ids ?? [])));
    setBusy(false);
  };
  return (
    <Dialog
      open={props.ids !== null}
      onClose={close}
      title={result() ? "Deleted" : `Delete ${count()} ${noun(count())}?`}
      size="sm"
      footer={
        <Show
          when={!result()}
          fallback={
            <Button variant="primary" autofocus onClick={close}>
              Done
            </Button>
          }
        >
          <Button variant="ghost" autofocus onClick={close}>
            Cancel
          </Button>
          <Button variant="danger" loading={busy()} disabled={!ready()} onClick={() => void run()}>
            {`Delete ${count()} ${noun(count())}`}
          </Button>
        </Show>
      }
    >
      <Show
        when={result()}
        fallback={
          <div
            class="cms-fields"
            // Enter cancels, as Escape does: only a click or a keypress on the button deletes.
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              close();
            }}
          >
            <Show when={briefs()} fallback={<p class="cms-muted">Checking what is selected…</p>}>
              <p>
                {props.pages ? `This deletes ${count()} ${noun(count())}${kinds().length > 1 ? `: ${said(kinds())}` : ""}.` : `This deletes ${said(kinds())}.`}
                {props.hidden ? ` ${props.hidden} of them ${props.hidden === 1 ? "isn't" : "aren't"} shown in the list now.` : ""}
              </p>
              <ul class="cms-issues" aria-label={props.pages ? "Pages to delete" : props.assets ? "Assets to delete" : "Entries to delete"}>
                <For each={briefs()!.slice(0, NAMED)}>{(brief) => <li>{brief.label}</li>}</For>
                <Show when={count() > NAMED}>
                  <li class="cms-muted">and {count() - NAMED} more</li>
                </Show>
              </ul>
              <p hidden={props.assets}>
                {published() === 0
                  ? `None of them is published.`
                  : published() === 1
                    ? `1 of them is published, so it will leave the site.`
                    : `${published()} of them are published, so they will leave the site.`}
              </p>
              <Callout tone="danger" title="This can't be undone" role="note">
                {props.assets ? "Deleting them removes their stored files." : "Deleting them removes their drafts, what is published and their history."}
                {props.pages ? " Addresses that lead to them are removed too." : ""}
              </Callout>
              <Show when={mustType()}>
                <Input aria-label={`Type ${count()} to confirm`} placeholder={`Type ${count()} to confirm`} inputmode="numeric" value={typed()} onInput={(event) => setTyped(event.currentTarget.value)} />
              </Show>
            </Show>
          </div>
        }
      >
        {(done) => (
          <div class="cms-fields">
            <p>{done().deleted.length === 0 ? `Nothing was deleted.` : `Deleted ${done().deleted.length} ${noun(done().deleted.length)}.`}</p>
            <Show when={done().kept.length > 0}>
              <Callout tone="warning" title={`${done().kept.length} ${done().kept.length === 1 ? "is" : "are"} still referenced, so ${done().kept.length === 1 ? "it" : "they"} can't be deleted`} role="note">
                Remove them from these places first.
              </Callout>
              <For each={done().kept}>
                {(kept) => (
                  <section class="cms-fields" aria-label={kept.label}>
                    <p class="cms-table-primary">{kept.label}</p>
                    <WhereUsed id={kept.id} usage={kept.usage} label={`“${kept.label}” is referenced in/on:`} />
                  </section>
                )}
              </For>
            </Show>
            <Show when={done().failed.length > 0}>
              <Callout tone="danger" title={`Couldn't delete ${done().failed.length} ${noun(done().failed.length)}`} role="alert">
                <ul class="cms-issues">
                  <For each={done().failed}>{(failed) => <li>{`${failed.label}: ${failed.message}`}</li>}</For>
                </ul>
              </Callout>
            </Show>
          </div>
        )}
      </Show>
    </Dialog>
  );
}
