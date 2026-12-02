import { FRAGMENT, STYLE_PARAM, STYLE_PARAM_PROPERTIES, emptyValue, findBlock, fragmentIdOf, humanize, isQuery, isUnset, overrideFor, overridesOf, styleParamField, walkBlocks, type AnyField, type Block, type FragmentParam, type PropPath, type RegionDef, type ResolvedFragment } from "@cms/core";
import { Button, Dialog, Field, Icon, IconButton, Input, Select, Skeleton } from "@cms/ui";
import { Component, SquarePen, Unlink, X } from "@cms/ui/icons";
import { For, Show, createSignal } from "solid-js";
import type { PageSummary } from "../api";
import { useEnv } from "../shell/env";
import { FieldInput, type FieldContext } from "../fields/FieldInput";
import { componentLabel, fieldLabel } from "../shell/labels";
import type { Session } from "./session";

const copy = <T,>(value: T): T => (value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T));

/** A parameter with what it stands for: the block inside the fragment, and that block's field. */
function describe(config: FieldContext["config"], fragment: Pick<ResolvedFragment, "blocks">, param: FragmentParam) {
  const inner = findBlock(fragment.blocks, param.block);
  // A style parameter is set with a token of its property's group; any other, with the field it stands for.
  const field: AnyField | undefined = inner ? (styleParamField(param.prop) ?? config.components.get(inner.type)?.props[param.prop]) : undefined;
  if (!inner || !field || isQuery(field) || field.kind === "pageQuery") return undefined;
  // As a parameter the field is never required: left empty, the fragment's own value stands.
  const optional = { ...field, options: { ...field.options, required: false } } as AnyField;
  return { inner, field: optional, label: param.label || fieldLabel(param.prop, field) };
}

/**
 * The Content panel for a fragment instance: the fragment's parameters, each with the input of the field it stands
 * for, and what can be done with the instance. A parameter left empty shows the fragment's own value on the canvas.
 */
export function InstancePanel(props: { session: Session; block: Block; context: FieldContext; onEdit?: (() => void) | undefined; onOpen: () => void }) {
  const fragment = () => props.session.state.fragments[fragmentIdOf(props.block) ?? ""];
  const name = () => fragment()?.name ?? props.session.state.library.find((known) => known.id === fragmentIdOf(props.block))?.name ?? "Fragment";
  const params = () => (fragment()?.params ?? []).flatMap((param) => (describe(props.context.config, fragment()!, param) ? [{ param, ...describe(props.context.config, fragment()!, param)! }] : []));
  const given = (inner: Block, prop: string) => (fragment() ? overrideFor(fragment()!, overridesOf(props.block), inner, prop) : undefined);
  const change = (inner: Block, prop: string, field: AnyField, path: PropPath, value: unknown) => {
    const target = { id: inner.id, type: inner.type, ...(inner.v ? { v: inner.v } : {}) };
    if (path.length === 0) return props.session.setOverride(props.block.id, target, prop, isUnset(value) ? undefined : value);
    // A change inside a value (one item of a list, one side of a link) starts from what is showing: this place's value, or the fragment's.
    let whole = copy(given(inner, prop) ?? inner.props[prop] ?? emptyValue(field)) as Record<string | number, unknown>;
    if (typeof whole !== "object" || whole === null) whole = {};
    let holder = whole;
    for (const key of path.slice(0, -1)) holder = (holder[key] ??= {}) as Record<string | number, unknown>;
    holder[path[path.length - 1]!] = value;
    props.session.setOverride(props.block.id, target, prop, whole);
  };
  return (
    <div class="cms-inspector-fields" data-fragment-instance="">
      <div>
        <p class="cms-caps">Fragment</p>
        <h2 class="cms-inspector-title">{name()}</h2>
      </div>
      <Show when={fragment()} fallback={<Skeleton lines={3} />}>
        <Show when={params().length > 0} fallback={<p class="cms-muted">This fragment looks the same everywhere it's used. To allow per-page changes, edit the fragment and add parameters.</p>}>
          <div class="cms-fields" role="group" aria-label="Parameters">
            <For each={params()} keyed={(entry) => `${entry.param.block}/${entry.param.prop}`}>
              {(entry) => (
                <div class="cms-param" data-set={given(entry().inner, entry().param.prop) !== undefined ? "" : undefined}>
                  <FieldInput
                    context={props.context}
                    field={entry().field}
                    label={entry().label}
                    path={`overrides/${entry().inner.id}/${entry().param.prop}`}
                    value={given(entry().inner, entry().param.prop)}
                    onChange={(path, value) => change(entry().inner, entry().param.prop, entry().field, path, value)}
                  />
                  <Show
                    when={given(entry().inner, entry().param.prop) !== undefined}
                    fallback={<p class="cms-field-help">Falls back to the fragment's default value.</p>}
                  >
                    <Button size="sm" variant="ghost" aria-label={`Use the fragment's ${entry().label.toLowerCase()}`} onClick={() => change(entry().inner, entry().param.prop, entry().field, [], undefined)}>
                      Use the fragment's value
                    </Button>
                  </Show>
                </div>
              )}
            </For>
          </div>
        </Show>
      </Show>
      <div class="cms-fragment-actions">
        <Show when={props.onEdit}>
          {(edit) => (
            <Button variant="secondary" icon={SquarePen} onClick={() => edit()()}>
              Edit fragment
            </Button>
          )}
        </Show>
        <Button variant="ghost" icon={Component} onClick={() => props.onOpen()}>
          Open fragment on its own
        </Button>
        <Button variant="ghost" icon={Unlink} onClick={() => props.session.detach()}>
          Detach
        </Button>
      </div>
    </div>
  );
}

/** The parameters of the fragment being edited: what each is called where the fragment is placed, and a way to withdraw it. */
export function FragmentParams(props: { session: Session; config: FieldContext["config"] }) {
  const doc = () => props.session.state.doc;
  const params = () => (doc()?.fields.params as FragmentParam[] | undefined) ?? [];
  const rename = (index: number, label: string) => {
    const next = copy(params());
    if (label) next[index]!.label = label;
    else delete next[index]!.label;
    props.session.dispatch({ type: "setField", path: ["params"], value: next });
  };
  return (
    <section class="cms-inspector-fields" aria-label="Parameters">
      <h2 class="cms-inspector-title">Parameters</h2>
      <p class="cms-muted">A parameter is a field that each page using this fragment can set for itself. Where a page leaves it empty, the fragment's own value shows.</p>
      <Show when={params().length > 0} fallback={<p class="cms-muted">No parameters yet.</p>}>
        <ul class="cms-rows">
          <For each={params()} keyed={(param) => `${param.block}/${param.prop}`}>
            {(param, index) => {
              const about = () => describe(props.config, { blocks: doc()?.blocks ?? [] }, param());
              const what = () => (about() ? `${componentLabel(props.config, about()!.inner.type)} › ${fieldLabel(param().prop, about()!.field)}` : "A block that's been removed");
              return (
                <li class="cms-param-row" data-param={`${param().block}/${param().prop}`}>
                  <Field label={what()}>
                    <Input value={param().label ?? ""} placeholder={about() ? fieldLabel(param().prop, about()!.field) : ""} onInput={(event) => rename(index(), event.currentTarget.value)} />
                  </Field>
                  <IconButton size="sm" icon={X} label={`Remove ${what()} as a parameter`} onClick={() => props.session.toggleParam(param().block, param().prop)} />
                </li>
              );
            }}
          </For>
        </ul>
      </Show>
      <AddParam session={props.session} config={props.config} />
      <OfferStyle session={props.session} config={props.config} />
    </section>
  );
}

/** The fragment's blocks, each named by its component, numbered where several share one. */
function namedBlocks(session: Session, config: FieldContext["config"]) {
  const blocks = [...walkBlocks(session.state.doc?.blocks ?? [])].filter((block) => block.type !== FRAGMENT);
  return blocks.map((block) => {
    const same = blocks.filter((other) => other.type === block.type);
    return { block, label: same.length > 1 ? `${componentLabel(config, block.type)} ${same.indexOf(block) + 1}` : componentLabel(config, block.type) };
  });
}

/** Offers one of a block's fields as a parameter, chosen from the fragment's blocks and their fields (PARAM-1). */
function AddParam(props: { session: Session; config: FieldContext["config"] }) {
  const params = () => (props.session.state.doc?.fields.params as FragmentParam[] | undefined) ?? [];
  const fieldsOf = (block: Block) =>
    Object.entries(props.config.components.get(block.type)?.props ?? {})
      .filter(([name, field]) => !isQuery(field) && field.kind !== "pageQuery" && !params().some((param) => param.block === block.id && param.prop === name))
      .map(([name, field]) => ({ value: name, label: fieldLabel(name, field) }));
  const blocks = () => namedBlocks(props.session, props.config).filter((each) => fieldsOf(each.block).length > 0);
  const [chosenBlock, setChosenBlock] = createSignal<string>();
  const [chosenField, setChosenField] = createSignal<string>();
  const block = () => blocks().find((each) => each.block.id === chosenBlock()) ?? blocks()[0];
  const fields = () => (block() ? fieldsOf(block()!.block) : []);
  const field = () => fields().find((each) => each.value === chosenField())?.value ?? fields()[0]?.value;
  const add = () => {
    const at = block();
    const name = field();
    if (!at || !name) return;
    props.session.toggleParam(at.block.id, name);
    setChosenField(undefined);
  };
  return (
    <Show when={blocks().length > 0}>
      <div class="cms-fields" role="group" aria-label="Add a parameter">
        <h3 class="cms-caps">Add a parameter</h3>
        <Field label="Block">
          <Select
            value={block()?.block.id ?? ""}
            onChange={(event) => {
              setChosenBlock(event.currentTarget.value);
              setChosenField(undefined);
            }}
            options={blocks().map((each) => ({ value: each.block.id, label: each.label }))}
          />
        </Field>
        <Field label="Field">
          <Select value={field() ?? ""} onChange={(event) => setChosenField(event.currentTarget.value)} options={fields()} />
        </Field>
        <Button size="sm" variant="secondary" disabled={!field()} onClick={add}>
          Add parameter
        </Button>
      </div>
    </Show>
  );
}

/** Offers one of a block's style properties as a parameter: each place then picks one of the site's tokens for it. */
function OfferStyle(props: { session: Session; config: FieldContext["config"] }) {
  const named = () => namedBlocks(props.session, props.config);
  const blocks = () => named().map((each) => each.block);
  const name = (block: Block) => named().find((each) => each.block === block)?.label ?? componentLabel(props.config, block.type);
  // Only the properties the site has tokens for.
  const properties = () =>
    STYLE_PARAM_PROPERTIES.filter((property) => {
      const group = (styleParamField(STYLE_PARAM + property) as unknown as { group: string }).group;
      return Object.keys(props.config.tokens).some((token) => token.startsWith(`${group}.`));
    });
  const [chosenBlock, setChosenBlock] = createSignal<string>();
  const [chosenProperty, setChosenProperty] = createSignal<string>();
  const block = () => chosenBlock() ?? blocks()[0]?.id ?? "";
  const property = () => chosenProperty() ?? properties()[0] ?? "";
  const offered = () => ((props.session.state.doc?.fields.params as FragmentParam[] | undefined) ?? []).some((param) => param.block === block() && param.prop === STYLE_PARAM + property());
  return (
    <Show when={blocks().length > 0 && properties().length > 0}>
      <div class="cms-fields" role="group" aria-label="Add a style parameter">
        <h3 class="cms-caps">Add a style parameter</h3>
        <Field label="Block">
          <Select value={block()} onChange={(event) => setChosenBlock(event.currentTarget.value)} options={blocks().map((each) => ({ value: each.id, label: name(each) }))} />
        </Field>
        <Field label="Style" help="Each use of the fragment can pick its own value for this style from the site's design tokens.">
          <Select value={property()} onChange={(event) => setChosenProperty(event.currentTarget.value)} options={properties().map((each) => ({ value: each, label: humanize(each) }))} />
        </Field>
        <Button size="sm" variant="secondary" disabled={offered()} onClick={() => props.session.toggleParam(block(), STYLE_PARAM + property())}>
          {offered() ? "Offered" : "Add style parameter"}
        </Button>
      </div>
    </Show>
  );
}

/**
 * Says, while a fragment is being edited, that the edit is not to this page alone. A bar above the canvas, there for as
 * long as the editing is. A layout region's says it is on every page (PREVIEW-2).
 */
export function FragmentBanner(props: { name: string; pages: PageSummary[] | undefined; region?: RegionDef | undefined; onDone?: (() => void) | undefined }) {
  const env = useEnv();
  const count = () => props.pages?.length ?? 0;
  return (
    <div class="cms-fragment-bar" role="note" data-region={props.region?.name}>
      <Icon icon={Component} />
      <Show
        when={props.region}
        fallback={
          <p class="cms-fragment-bar-text">
            <strong>{props.pages ? `Editing fragment, used on ${count()} page${count() === 1 ? "" : "s"}` : "Editing fragment"}</strong>
            <Show when={count() > 0}>
              <span class="cms-fragment-pages">
                {": "}
                <For each={props.pages}>
                  {(page, index) => (
                    <>
                      {index() > 0 ? ", " : ""}
                      <a {...env.router.link(`${env.basePath}/pages/${encodeURIComponent(page.id)}`)}>{page.title || page.path}</a>
                    </>
                  )}
                </For>
              </span>
            </Show>
            <span class="cms-muted">{`. Changes to “${props.name || "Untitled"}” show everywhere it is placed, once it is published.`}</span>
          </p>
        }
      >
        {(region) => (
          <p class="cms-fragment-bar-text">
            <strong>{`Editing the ${region().label.toLowerCase()}, on every page`}</strong>
            <span class="cms-muted">. Changes here apply to every page once they are published.</span>
          </p>
        )}
      </Show>
      <Show when={props.onDone}>
        {(done) => (
          <Button size="sm" variant={props.region ? "primary" : "secondary"} onClick={() => done()()}>
            {props.region ? "Done" : "Back to the page"}
          </Button>
        )}
      </Show>
    </div>
  );
}

/** Asks what to call a fragment made from the selected blocks. */
export function CreateFragmentDialog(props: { open: boolean; count: number; onClose: () => void; onCreate: (name: string) => Promise<string | undefined> }) {
  const [name, setName] = createSignal("");
  const [problem, setProblem] = createSignal<string>();
  const [busy, setBusy] = createSignal(false);
  const close = () => {
    setName("");
    setProblem(undefined);
    props.onClose();
  };
  const create = async () => {
    setBusy(true);
    const failed = await props.onCreate(name().trim());
    setBusy(false);
    if (failed) setProblem(failed);
    else close();
  };
  return (
    <Dialog open={props.open} onClose={close} title="Create fragment" size="sm" description={`${props.count === 1 ? "The selected block is" : `The ${props.count} selected blocks are`} saved as a fragment, to place here and anywhere else. This place keeps showing ${props.count === 1 ? "it" : "them"}, as an instance.`}>
      <form
        class="cms-fields"
        onSubmit={(event) => {
          event.preventDefault();
          if (name().trim()) void create();
        }}
      >
        <Field label="Name" required error={problem()}>
          <Input value={name()} autofocus onInput={(event) => setName(event.currentTarget.value)} />
        </Field>
        <div class="cms-dialog-actions">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={busy()} disabled={busy() || !name().trim()}>
            Create fragment
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
