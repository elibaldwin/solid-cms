import { applyOp, labelOf, type Issue, type PropPath } from "@cms/core";
import { Button, Callout, Dialog, Field, Icon, Input, Select } from "@cms/ui";
import { Link2 } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createStore, snapshot } from "solid-js";
import { useEnv } from "./env";
import { typeLabel } from "./labels";
import type { FieldContext } from "./fields/FieldInput";
import { PropsPanel } from "./PropsPanel";

const BLANK = "";
const slug = (text: string) =>
  text
    .normalize("NFKD")
    // The accents that normalizing split off their letters.
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** The address a page of a type would get from its title: the type's route with its last variable part filled in. */
export function suggestPath(route: string, title: string): string {
  const name = slug(title);
  const parts = route.split("/");
  const variable = parts.findLastIndex((part) => part.startsWith(":") || part.startsWith("*"));
  if (variable < 0) return route;
  parts[variable] = name;
  return parts.join("/") || "/";
}

/** Makes a page: its type, a blank start or one of the type's templates, a title and an address, and whatever else the type requires. */
export function NewPageDialog(props: { open: boolean; onClose: () => void }) {
  const env = useEnv();
  const types = () => [...env.config.pages.values()];
  const [state, setState] = createStore<{ type: string; template: string; title: string; path: string; pathEdited: boolean; fields: Record<string, unknown>; issues: Issue[]; busy: boolean }>({
    type: "",
    template: BLANK,
    title: "",
    path: "",
    pathEdited: false,
    fields: {},
    issues: [],
    busy: false,
  });
  const def = () => env.config.pages.get(state.type) ?? types()[0];
  const path = () => (state.pathEdited ? state.path : suggestPath(def()?.route ?? "/*path", state.title));
  // Whatever else the type can't do without, such as the post a blog page shows.
  const required = createMemo(() =>
    Object.fromEntries(Object.entries(def()?.fields ?? {}).filter(([name, field]) => !["title", "path", "blocks"].includes(name) && field.options.required && field.options.default === undefined)),
  );
  const context: FieldContext = { config: env.config, api: env.api, issues: [] };
  const close = () => {
    setState((draft) => {
      Object.assign(draft, { type: "", template: BLANK, title: "", path: "", pathEdited: false, fields: {}, issues: [], busy: false });
    });
    props.onClose();
  };
  const create = async () => {
    const type = def();
    if (!type) return;
    setState((draft) => void (draft.busy = true));
    const data = { ...(snapshot(state.fields) as Record<string, unknown>), ...("title" in type.fields ? { title: state.title } : {}), path: path() };
    // Server function arguments travel as JSON, which has no undefined: an argument that isn't given is left off.
    const made = await (state.template ? env.api.createPage(type.name, data, state.template) : env.api.createPage(type.name, data));
    if (made.ok) {
      close();
      env.router.navigate(`${env.basePath}/pages/${encodeURIComponent(made.id)}`);
    } else {
      setState((draft) => {
        draft.issues = made.issues;
        draft.busy = false;
      });
    }
  };
  return (
    <Dialog
      open={props.open}
      onClose={close}
      title="New page"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" loading={state.busy} disabled={state.busy} onClick={() => void create()}>
            Create page
          </Button>
        </>
      }
    >
      <div class="cms-fields">
        <Show when={state.issues.length > 0}>
          <Callout tone="danger" title="The page wasn't created" role="alert">
            <ul class="cms-issues" aria-label="Problems">
              <For each={state.issues}>{(issue) => <li>{`${issue.path ? `${labelOf(def()?.fields[issue.path], issue.path)}: ` : ""}${issue.message}`}</li>}</For>
            </ul>
          </Callout>
        </Show>
        <Show when={types().length > 1}>
          <Field label="Type">
            <Select
              value={def()?.name}
              options={types().map((type) => ({ value: type.name, label: typeLabel(env.config, type.name) }))}
              onChange={(event) => {
                const type = event.currentTarget.value;
                setState((draft) => {
                  draft.type = type;
                  draft.template = BLANK;
                  draft.fields = {};
                });
              }}
            />
          </Field>
        </Show>
        <Show when={(def()?.templates.length ?? 0) > 0}>
          <fieldset class="cms-choices">
            <legend class="cms-field-label">Start from</legend>
            <For each={[{ name: BLANK, label: "A blank page", description: "Nothing on it yet." }, ...(def()?.templates ?? [])]}>
              {(template) => (
                <label class="cms-choice">
                  <input type="radio" name="cms-page-template" value={template.name} checked={state.template === template.name} onChange={() => setState((draft) => void (draft.template = template.name))} />
                  <span>
                    <span class="cms-choice-label">{template.label ?? template.name}</span>
                    <Show when={template.description}>
                      <span class="cms-muted">{template.description}</span>
                    </Show>
                  </span>
                </label>
              )}
            </For>
          </fieldset>
        </Show>
        <Show when={def() && "title" in def()!.fields}>
          <Field label="Title" required>
            <Input value={state.title} onInput={(event) => setState((draft) => void (draft.title = event.currentTarget.value))} />
          </Field>
        </Show>
        <Field label="Address" required help="Where the page will be on the site. It follows the title until you change it.">
          <Input
            class="cms-mono"
            value={path()}
            onInput={(event) => {
              const value = event.currentTarget.value;
              setState((draft) => {
                draft.path = value;
                draft.pathEdited = true;
              });
            }}
          />
        </Field>
        <Show when={Object.keys(required()).length > 0}>
          <PropsPanel
            context={context}
            fields={required()}
            values={state.fields}
            onChange={(at: PropPath, value) => setState((draft) => void applyOp({ fields: draft.fields, blocks: [] }, { type: "setField", path: at, value }))}
          />
        </Show>
      </div>
    </Dialog>
  );
}

/** Asks before deleting a page, and says what links to it. A page that something links to can't be deleted. */
export function DeletePageDialog(props: { page: { id: string; title: string } | null; noun?: "page" | "fragment"; onClose: () => void; onDeleted: () => void }) {
  const noun = () => props.noun ?? "page";
  const env = useEnv();
  const [state, setState] = createStore<{ issues: Issue[]; busy: boolean }>({ issues: [], busy: false });
  const loaded = createMemo(() => (props.page ? env.api.loadEntry(props.page.id) : null));
  const close = () => {
    setState((draft) => {
      draft.issues = [];
      draft.busy = false;
    });
    props.onClose();
  };
  const remove = async (id: string) => {
    setState((draft) => void (draft.busy = true));
    const result = await env.api.deleteEntry(id);
    setState((draft) => {
      draft.busy = false;
      draft.issues = result.ok ? [] : result.issues;
    });
    if (result.ok) props.onDeleted();
  };
  return (
    <Dialog open={props.page !== null} onClose={close} title={`Delete “${props.page?.title || "Untitled"}”?`} size="sm">
      <Show when={props.page}>
        {(page) => (
          <Loading fallback={<p class="cms-muted">Looking for what links to it…</p>}>
            <div class="cms-fields">
              <Show
                when={(loaded()?.usages.length ?? 0) > 0}
                fallback={<p>{noun() === "page" ? "Nothing links to this page." : "Nothing uses this fragment."} Deleting it removes its draft, what is published and its history, and can't be undone.</p>}
              >
                <Callout tone="warning" title={noun() === "page" ? "This page is linked to" : "This fragment is in use"} role="note">
                  {noun() === "page" ? "Remove these links first. A page that others point at can't be deleted from under them." : "Remove or detach it in these places first. A fragment can't be deleted from under what shows it."}
                </Callout>
                <ul class="cms-rows" aria-label="Where used">
                  <For each={loaded()?.usages}>
                    {(usage) => (
                      <li>
                        <Icon icon={Link2} class="cms-muted" />
                        <span>
                          {typeLabel(env.config, usage.type).toLowerCase()} "{usage.id}" ({usage.stage}) at {usage.path}
                        </span>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
              <Show when={state.issues.length > 0}>
                <Callout tone="danger" title="Not deleted" role="alert">
                  <ul class="cms-issues" aria-label="Problems">
                    <For each={state.issues}>{(issue) => <li>{issue.message}</li>}</For>
                  </ul>
                </Callout>
              </Show>
              <div class="cms-dialog-actions">
                <Button variant="ghost" onClick={close}>
                  Cancel
                </Button>
                <Button variant="danger" loading={state.busy} disabled={state.busy || (loaded()?.usages.length ?? 0) > 0} onClick={() => void remove(page().id)}>
                  Delete {noun()}
                </Button>
              </div>
            </div>
          </Loading>
        )}
      </Show>
    </Dialog>
  );
}
