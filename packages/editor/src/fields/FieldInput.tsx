import { emptyValue, fieldsOf, isRef, itemOf, type AnyField, type CmsConfig, type Issue, type LinkValue, type PropPath, type RichTextDoc } from "@cms/core";
import { dynamic } from "@solidjs/web";
import { For, Loading, Match, Repeat, Show, Switch, createSignal } from "solid-js";
import type { EditorApi } from "../api";
import { extensionsOf } from "../extensions";
import { RefPicker } from "./RefPicker";
import { RichTextInput } from "./RichTextInput";

export interface FieldContext {
  config: CmsConfig;
  api: EditorApi;
  /** Validation issues for the thing being edited, with paths relative to it ("items.0.title"). */
  issues: Issue[];
}

interface Props {
  context: FieldContext;
  field: AnyField;
  label: string;
  /** Path of this value within the thing being edited, for matching issues. */
  path: string;
  value: unknown;
  /** Reports a new value at a path relative to this field. An empty path replaces the whole value. */
  onChange: (path: PropPath, value: unknown) => void;
}

const toLocal = (iso: unknown) => (typeof iso === "string" && !Number.isNaN(Date.parse(iso)) ? new Date(iso).toISOString().slice(0, 16) : "");

function JsonInput(props: { label: string; value: unknown; onChange: (value: unknown) => void }) {
  const [invalid, setInvalid] = createSignal(false);
  return (
    <>
      <textarea
        aria-label={props.label}
        rows="4"
        value={props.value === undefined ? "" : JSON.stringify(props.value, null, 2)}
        onChange={(event) => {
          try {
            props.onChange(event.currentTarget.value.trim() === "" ? undefined : JSON.parse(event.currentTarget.value));
            setInvalid(false);
          } catch {
            setInvalid(true);
          }
        }}
      />
      <Show when={invalid()}>
        <small class="cms-issue">This is not valid JSON, so it was not applied.</small>
      </Show>
    </>
  );
}

function LinkInput(props: { context: FieldContext; label: string; value: LinkValue | undefined; onChange: (value: LinkValue) => void }) {
  const kind = () => props.value?.type ?? "external";
  return (
    <div class="cms-link">
      <select aria-label={`${props.label} kind`} value={kind()} onChange={(event) => props.onChange(event.currentTarget.value === "internal" ? { type: "internal", ref: "" } : { type: "external", url: "" })}>
        <option value="external">URL</option>
        <option value="internal">Page</option>
      </select>
      <Show
        when={props.value?.type === "internal" ? props.value : undefined}
        fallback={
          <input
            type="text"
            aria-label={`${props.label} URL`}
            value={props.value?.type === "external" ? props.value.url : ""}
            onInput={(event) => props.onChange({ type: "external", url: event.currentTarget.value })}
          />
        }
      >
        {(internal) => (
          <RefPicker
            api={props.context.api}
            label={`${props.label} page`}
            types={[...props.context.config.pages.keys()]}
            many={false}
            value={internal().ref ? [internal().ref] : []}
            onChange={([id]) => props.onChange({ type: "internal", ref: id ?? "" })}
          />
        )}
      </Show>
    </div>
  );
}

/** The default input for a field, by its kind. Objects and lists recurse into their own fields. */
export function FieldInput(props: Props) {
  const issue = () => props.context.issues.find((candidate) => candidate.path === props.path)?.message;
  const set = (value: unknown) => props.onChange([], value);
  const choices = () => (props.field as unknown as { choices?: readonly string[] }).choices ?? [];
  const items = () => (Array.isArray(props.value) ? (props.value as unknown[]) : []);
  const tokens = () => Object.keys(props.context.config.tokens).filter((name) => name.startsWith(`${(props.field as unknown as { group: string }).group}.`));
  // A plugin's input for this field, if one claims it: by kind, or by its own test.
  const custom = () =>
    extensionsOf(props.context.config).inputs.find((input) => (input.match ? input.match(props.field, props.label) : input.kind === props.field.kind));
  const Custom = dynamic(() => custom()?.component);

  return (
    <div class="cms-field" data-kind={props.field.kind}>
      <span class="cms-field-label">
        {props.label}
        {props.field.options.required ? " *" : ""}
      </span>
      <Switch fallback={<small>{props.field.kind} fields can't be edited here.</small>}>
        <Match when={custom()}>
          <Loading fallback={<small>Loading…</small>}>
            <Custom config={props.context.config} field={props.field} label={props.label} value={props.value} onChange={set} issue={issue()} />
          </Loading>
        </Match>
        <Match when={props.field.kind === "text"}>
          <input type="text" aria-label={props.label} value={(props.value as string | undefined) ?? ""} onInput={(event) => set(event.currentTarget.value)} />
        </Match>
        <Match when={props.field.kind === "number"}>
          <input
            type="number"
            aria-label={props.label}
            value={(props.value as number | undefined) ?? ""}
            onInput={(event) => set(event.currentTarget.value === "" ? undefined : event.currentTarget.valueAsNumber)}
          />
        </Match>
        <Match when={props.field.kind === "boolean"}>
          <input type="checkbox" aria-label={props.label} checked={props.value === true} onChange={(event) => set(event.currentTarget.checked)} />
        </Match>
        <Match when={props.field.kind === "select"}>
          <select aria-label={props.label} value={(props.value as string | undefined) ?? ""} onChange={(event) => set(event.currentTarget.value)}>
            <For each={choices()}>{(choice) => <option value={choice}>{choice}</option>}</For>
          </select>
        </Match>
        <Match when={props.field.kind === "date"}>
          <input type="date" aria-label={props.label} value={(props.value as string | undefined) ?? ""} onInput={(event) => set(event.currentTarget.value || undefined)} />
        </Match>
        <Match when={props.field.kind === "datetime"}>
          <input
            type="datetime-local"
            aria-label={props.label}
            value={toLocal(props.value)}
            onInput={(event) => set(event.currentTarget.value ? new Date(`${event.currentTarget.value}Z`).toISOString() : undefined)}
          />
        </Match>
        <Match when={props.field.kind === "token"}>
          <select aria-label={props.label} value={(props.value as { token: string } | undefined)?.token ?? ""} onChange={(event) => set(event.currentTarget.value ? { token: event.currentTarget.value } : undefined)}>
            <option value="">None</option>
            <For each={tokens()}>{(name) => <option value={name}>{name}</option>}</For>
          </select>
        </Match>
        <Match when={props.field.kind === "richText"}>
          <RichTextInput label={props.label} value={props.value as RichTextDoc | undefined} onChange={set} />
        </Match>
        <Match when={props.field.kind === "json"}>
          <JsonInput label={props.label} value={props.value} onChange={set} />
        </Match>
        <Match when={props.field.kind === "link"}>
          <LinkInput context={props.context} label={props.label} value={props.value as LinkValue | undefined} onChange={set} />
        </Match>
        <Match when={isRef(props.field) ? props.field : undefined}>
          {(ref) => (
            <RefPicker
              api={props.context.api}
              label={props.label}
              types={[...ref().targets]}
              many={ref().kind === "refs"}
              value={ref().kind === "refs" ? (items() as string[]) : props.value ? [props.value as string] : []}
              onChange={(ids) => set(ref().kind === "refs" ? ids : ids[0])}
            />
          )}
        </Match>
        <Match when={fieldsOf(props.field)}>
          {(nested) => (
            <fieldset class="cms-group">
              <For each={Object.entries(nested())}>
                {([name, field]) => (
                  <FieldInput
                    context={props.context}
                    field={field}
                    label={name}
                    path={`${props.path}.${name}`}
                    value={(props.value as Record<string, unknown> | undefined)?.[name]}
                    onChange={(path, value) =>
                      // Until the object exists, the first edit has to create it whole.
                      typeof props.value === "object" && props.value !== null ? props.onChange([name, ...path], value) : props.onChange([], { [name]: value })
                    }
                  />
                )}
              </For>
            </fieldset>
          )}
        </Match>
        <Match when={itemOf(props.field)}>
          {(item) => (
            <div class="cms-list-input">
              {/* Rows are rendered by position, so typing in one doesn't re-create its input. */}
              <Repeat count={items().length}>
                {(index) => (
                  <div class="cms-list-item">
                    <FieldInput
                      context={props.context}
                      field={item()}
                      label={`${props.label} ${index + 1}`}
                      path={`${props.path}.${index}`}
                      value={items()[index]}
                      onChange={(path, value) => props.onChange([index, ...path], value)}
                    />
                    <button type="button" aria-label={`Remove ${props.label} ${index + 1}`} onClick={() => set(items().filter((_item, at) => at !== index))}>
                      ×
                    </button>
                  </div>
                )}
              </Repeat>
              <button type="button" onClick={() => set([...items(), emptyValue(item()) ?? null])}>
                Add to {props.label}
              </button>
            </div>
          )}
        </Match>
      </Switch>
      <Show when={props.field.options.help}>
        <small>{props.field.options.help}</small>
      </Show>
      <Show when={issue()}>
        <small class="cms-issue" role="note">
          {issue()}
        </small>
      </Show>
    </div>
  );
}
