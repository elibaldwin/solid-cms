import type { Issue } from "@cms/core";
import { Button, Dialog, Field, Input, Tree } from "@cms/ui";
import { FolderOutput } from "@cms/ui/icons";
import { Show, createSignal } from "solid-js";
import type { AssetFolders, SaveResult } from "../../api";
import { folderNodes } from "./FolderTree";

const message = (issues: Issue[]) => issues.map((issue) => issue.message).join(" ");

/** A folder's name, for a new one or a rename. A name can't hold a slash: a folder inside another is made from that one. */
export function FolderNameDialog(props: { open: boolean; title: string; description?: string; confirm: string; initial?: string; onSubmit: (name: string) => Promise<SaveResult>; onClose: () => void }) {
  const [name, setName] = createSignal(() => props.initial ?? "");
  const [error, setError] = createSignal("");
  const submit = async (event: SubmitEvent) => {
    event.preventDefault();
    const given = name().trim();
    if (!given) return void setError("Give the folder a name.");
    if (given.includes("/")) return void setError("A folder's name can't have a slash in it.");
    const result = await props.onSubmit(given);
    if (result.ok) props.onClose();
    else setError(message(result.issues));
  };
  return (
    <Dialog open={props.open} onClose={() => props.onClose()} title={props.title} description={props.description} size="sm">
      <form class="cms-folder-form" onSubmit={(event) => void submit(event)}>
        <Field label="Name">
          <Input value={name()} autofocus onInput={(event) => (setName(event.currentTarget.value), setError(""))} />
        </Field>
        <Show when={error()}>
          <p class="cms-field-error" role="alert">
            {error()}
          </p>
        </Show>
        <div class="cms-dialog-actions">
          <Button type="button" onClick={() => props.onClose()}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {props.confirm}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Where to: a folder chosen from the same tree, or the top level, or no folder. */
export function FolderPickDialog(props: {
  open: boolean;
  title: string;
  confirm: string;
  tree: AssetFolders;
  /** The row for no folder at all: "Not in a folder" for assets, "Top level" for a folder. */
  none: string;
  /** A folder that can't be chosen, with those in it: the one being moved. */
  skip?: string;
  onPick: (folder: string) => Promise<SaveResult>;
  onClose: () => void;
}) {
  const NONE = "$none";
  const [chosen, setChosen] = createSignal<string | undefined>();
  const [error, setError] = createSignal("");
  const nodes = () => [{ id: NONE, label: props.none, icon: FolderOutput }, ...folderNodes(props.tree, { skip: props.skip }).slice(2)];
  const pick = async () => {
    const folder = chosen();
    if (folder === undefined) return;
    const result = await props.onPick(folder === NONE ? "" : folder);
    if (result.ok) props.onClose();
    else setError(message(result.issues));
  };
  return (
    <Dialog
      open={props.open}
      onClose={() => props.onClose()}
      title={props.title}
      size="md"
      footer={
        <>
          <Button onClick={() => props.onClose()}>Cancel</Button>
          <Button variant="primary" disabled={chosen() === undefined} onClick={() => void pick()}>
            {props.confirm}
          </Button>
        </>
      }
    >
      <Tree class="cms-folder-tree cms-folder-pick" label="Folders" nodes={nodes()} selected={chosen()} startClosed onSelect={(node) => (setChosen(node.id), setError(""))} />
      <Show when={error()}>
        <p class="cms-field-error" role="alert">
          {error()}
        </p>
      </Show>
    </Dialog>
  );
}
