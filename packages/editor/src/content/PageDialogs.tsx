import { applyOp, fixedOf, labelOf, type FieldMap, type Issue, type PropPath } from "@cms/core";
import { Button, Callout, Dialog, Field, Input, Select } from "@cms/ui";
import { For, Loading, Show, createMemo, createStore, snapshot } from "solid-js";
import { useEnv } from "../shell/env";
import { fieldProblem, typeLabel } from "../shell/labels";
import type { FieldContext } from "../fields/FieldInput";
import { WhereUsed } from "./UsageList";
import { PropsPanel } from "../page-editor/PropsPanel";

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
/** `type` sets the page type to start with: a page type's list makes its own (TYPES-2). */
export function NewPageDialog(props: { open: boolean; onClose: () => void; type?: string | undefined }) {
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
  const def = () => env.config.pages.get(state.type || props.type || "") ?? types()[0];
  const path = () => (state.pathEdited ? state.path : suggestPath(def()?.route ?? "/*path", state.title));
  // Whatever else the type can't do without, such as the post a blog page shows, and what can only be given now (LOCK-1).
  const required = createMemo(() =>
    Object.fromEntries(Object.entries(def()?.fields ?? {}).filter(([name, field]) => !["title", "path", "blocks"].includes(name) && ((field.options.required && field.options.default === undefined) || fixedOf(field) === "once"))),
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
          <Callout tone="danger" title="Couldn't create the page" role="alert">
            <ul class="cms-issues" aria-label="Problems">
              <For each={state.issues}>{(issue) => <li>{fieldProblem(issue.path ? labelOf(def()?.fields[issue.path], issue.path) : "", issue.message)}</li>}</For>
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
            <For each={[{ name: BLANK, label: "Blank page", description: "Start from scratch." }, ...(def()?.templates ?? [])]}>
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
        <Field label="Address" required help="Generated from the title unless you change it.">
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
            entry="new"
            onChange={(at: PropPath, value) => setState((draft) => void applyOp({ fields: draft.fields, blocks: [] }, { type: "setField", path: at, value }))}
          />
        </Show>
      </div>
    </Dialog>
  );
}

/** Asks before deleting a page, and says what links to it. A page that something links to can't be deleted. */
export function DeletePageDialog(props: { page: { id: string; title: string } | null; noun?: string; onClose: () => void; onDeleted: () => void }) {
  const noun = () => props.noun ?? "page";
  const env = useEnv();
  const [state, setState] = createStore<{ issues: Issue[]; busy: boolean }>({ issues: [], busy: false });
  const loaded = createMemo(() => (props.page ? env.api.loadEntry(props.page.id) : null));
  // The redirects that lead to a page go with it (REDIR-4): the dialog says which.
  const leading = createMemo(() => (props.page && noun() === "page" ? env.api.pageRedirects(props.page.id) : null));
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
          <Loading fallback={<p class="cms-muted">Checking for links to this {noun()}…</p>}>
            <div class="cms-fields">
              <Show
                when={(loaded()?.usage.total ?? 0) > 0}
                fallback={<p>{noun() === "page" ? "Nothing links to this page." : `Nothing references this ${noun()}.`} Deleting it removes its draft, what is published and its history, and can't be undone.</p>}
              >
                <Callout tone="warning" title={noun() === "page" ? "This page is linked to" : `Other content references this ${noun()}`} role="note">
                  {noun() === "page"
                    ? "A page can't be deleted while other pages link to it. Remove these links first."
                    : noun() === "fragment"
                      ? "A fragment can't be deleted while other content references it. Remove or detach it in these places first."
                      : `This ${noun()} is still being referenced in other places. Remove those references before deleting.`}
                </Callout>
                <WhereUsed id={page().id} usage={loaded()!.usage} label="Referenced by" />
              </Show>
              <Show when={leading()?.rows.length}>
                {(count) => (
                  <p>
                    {count() === 1 ? "Another address leads to this page" : `${count()} other addresses lead to this page`}: <span class="cms-mono">{leading()!.rows.map((row) => row.path).join(", ")}</span>. Deleting
                    the page removes {count() === 1 ? "that redirect" : "those redirects"} too.
                  </p>
                )}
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
                <Button variant="danger" loading={state.busy} disabled={state.busy || (loaded()?.usage.total ?? 0) > 0} onClick={() => void remove(page().id)}>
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

/** A type's set-once fields: a copy can't take them from the page, nor be given them later (LOCK-3). */
export function onceFields(fields: FieldMap | undefined): FieldMap {
  return Object.fromEntries(Object.entries(fields ?? {}).filter(([, field]) => fixedOf(field) === "once"));
}

/**
 * What a copy is asked for before it is made: its set-once fields (LOCK-3), and the unique fields it must have
 * (UNIQUE-1), since it can't take the entry's own value.
 */
export function copyFields(fields: FieldMap | undefined): FieldMap {
  return Object.fromEntries(Object.entries(fields ?? {}).filter(([, field]) => fixedOf(field) === "once" || (field.options.unique && field.options.required)));
}

/** Copies a page whose type has set-once or required unique fields: they are asked for first, as the copy's own (LOCK-3, UNIQUE-1). */
export function DuplicateDialog(props: { page: { id: string; type: string; title: string } | null; noun?: string; onClose: () => void; onMade: (id: string) => void }) {
  const env = useEnv();
  const [state, setState] = createStore<{ fields: Record<string, unknown>; issues: Issue[]; busy: boolean }>({ fields: {}, issues: [], busy: false });
  const fields = () => copyFields(env.config.types.get(props.page?.type ?? "")?.fields);
  const context: FieldContext = { config: env.config, api: env.api, issues: [] };
  const close = () => {
    setState((draft) => {
      Object.assign(draft, { fields: {}, issues: [], busy: false });
    });
    props.onClose();
  };
  const copy = async () => {
    const page = props.page;
    if (!page || state.busy) return;
    setState((draft) => void (draft.busy = true));
    const made = await env.api.duplicateEntry(page.id, snapshot(state.fields));
    setState((draft) => void (draft.busy = false));
    if (!made.ok) return setState((draft) => void (draft.issues = made.issues));
    close();
    props.onMade(made.id);
  };
  return (
    <Dialog
      open={props.page !== null}
      onClose={close}
      title={`Duplicate “${props.page?.title || "Untitled"}”`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" loading={state.busy} disabled={state.busy} onClick={() => void copy()}>
            Duplicate
          </Button>
        </>
      }
    >
      <div class="cms-fields">
        <p>{Object.keys(onceFields(env.config.types.get(props.page?.type ?? "")?.fields)).length > 0 ? "The copy needs its own values for these. They can't be changed once it is made." : "The copy needs its own values for these."}</p>
        <Show when={state.issues.length > 0}>
          <Callout tone="danger" title={`Couldn't duplicate the ${props.noun ?? "page"}`} role="alert">
            <ul class="cms-issues" aria-label="Problems">
              <For each={state.issues}>{(issue) => <li>{fieldProblem(issue.path ? labelOf(fields()[issue.path], issue.path) : "", issue.message)}</li>}</For>
            </ul>
          </Callout>
        </Show>
        <PropsPanel context={context} fields={fields()} values={state.fields} entry="new" onChange={(at: PropPath, value) => setState((draft) => void applyOp({ fields: draft.fields, blocks: [] }, { type: "setField", path: at, value }))} />
      </div>
    </Dialog>
  );
}
