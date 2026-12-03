import { Button } from "@cms/ui";
import { FileDiff } from "@cms/ui/icons";
import { Show, createEffect, createSignal } from "solid-js";
import { useEnv } from "../shell/env";
import { ConfirmDialog } from "./ConfirmDialog";

/**
 * Asks before a publish (CONFIRM-1), saying what goes live: a first publish and where, or how many changes, with the
 * way to see them. Every Publish passes through it: the page editor's bar, an entry's form and a layout region's.
 */
export function PublishDialog(props: { open: boolean; entry: string; title: string; noun: string; published: boolean; path?: string | undefined; onConfirm: () => void; onReview?: () => void; onClose: () => void }) {
  const env = useEnv();
  // Undefined while counting; null when the changes can't be counted.
  const [count, setCount] = createSignal<number | null | undefined>(undefined);
  createEffect(
    () => (props.open && props.published ? props.entry : undefined),
    (entry) => {
      setCount(undefined);
      if (entry === undefined) return;
      let live = true;
      env.api.entryChanges(entry).then(
        (found) => live && setCount(found && found.changes.length > 0 ? found.changes.length : null),
        () => live && setCount(null),
      );
      return () => {
        live = false;
      };
    },
  );
  const changes = () => {
    const n = count();
    if (n === undefined) return "Counting the changes…";
    if (n === null) return "Your changes go live.";
    return n === 1 ? "1 change goes live." : `${n} changes go live.`;
  };
  return (
    <ConfirmDialog open={props.open} title={`Publish “${props.title || "Untitled"}”?`} confirm="Publish" danger={false} onConfirm={props.onConfirm} onClose={props.onClose}>
      <Show when={props.published} fallback={<p>{props.path ? `This ${props.noun} isn't live yet. Publishing puts it at ${props.path}.` : `This ${props.noun} isn't live yet. Publishing makes it live.`}</p>}>
        <p aria-live="polite">{changes()}</p>
        <Show when={props.onReview}>
          <div>
            <Button variant="secondary" icon={FileDiff} onClick={() => props.onReview?.()}>
              Review changes
            </Button>
          </div>
        </Show>
      </Show>
    </ConfirmDialog>
  );
}
