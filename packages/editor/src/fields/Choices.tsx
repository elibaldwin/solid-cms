import { choiceSlug, choicesFromOf, humanize, type AnyField } from "@cms/core";
import { Badge, Checkbox, Select } from "@cms/ui";
import { For, Loading, Show, createMemo } from "solid-js";
import type { FieldContext } from "./FieldInput";

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((each): each is string => typeof each === "string" && each !== "") : typeof value === "string" && value !== "" ? [value] : []);

/**
 * What a select or multi-select offers: its own list, or what the entries its sibling references point at hold
 * (FIELD-1), with each choice's label where the schema gives one (FIELD-2).
 */
function useChoices(props: { context: FieldContext; field: AnyField; valueOf: (name: string) => unknown }) {
  const from = () => choicesFromOf(props.field);
  // Each choice as stored, and as shown: a slug and its text where the field stores slugs.
  const options = createMemo(async (): Promise<{ value: string; label: string }[]> => {
    const source = from();
    const labels = (props.field.options as { labels?: Readonly<Record<string, string>> }).labels;
    if (!source) return ((props.field as unknown as { choices: readonly string[] }).choices as string[]).map((choice) => ({ value: choice, label: labels?.[choice] ?? choice }));
    const held = await props.context.api.choicesFrom(source.refs.flatMap((name) => strings(props.valueOf(name))), source.field);
    const seen = new Map(held.map((text) => [source.slug ? choiceSlug(text) : text, text]));
    return [...seen].map(([value, label]) => ({ value, label }));
  });
  const offered = () => options().map((option) => option.value);
  const label = (choice: string) => options().find((option) => option.value === choice)?.label ?? choice;
  // A value kept that isn't offered: one its references no longer hold, or one an import brought from outside the list.
  const flag = () => (from() ? "No longer offered" : "Not on the list");
  const empty = () => {
    const source = from();
    return source ? `Nothing to choose from yet: the choices are the ${humanize(source.field).toLowerCase()} of ${new Intl.ListFormat("en").format(source.refs.map((name) => humanize(name).toLowerCase()))}.` : "";
  };
  return { offered, label, flag, empty, from };
}

export function MultiChoice(props: { context: FieldContext; field: AnyField; label: string; value: unknown; valueOf: (name: string) => unknown; onChange: (value: string[] | undefined) => void }) {
  const choices = useChoices(props);
  const chosen = () => strings(props.value);
  const shown = () => [...choices.offered(), ...chosen().filter((each) => !choices.offered().includes(each))];
  return (
    <Loading fallback={<p class="cms-muted">Loading the choices…</p>}>
      <div class="cms-multi-select" role="group" aria-label={props.label}>
        <For each={shown()} fallback={<p class="cms-muted">{choices.empty()}</p>}>
          {(choice) => (
            <Checkbox
              checked={chosen().includes(choice)}
              onChange={(event) => {
                const on = event.currentTarget.checked;
                // Kept in the order offered, whatever order they were ticked in; one no longer offered stays where it was.
                const next = shown().filter((each) => (each === choice ? on : chosen().includes(each)));
                props.onChange(next.length > 0 ? next : undefined);
              }}
            >
              {choices.label(choice)}
              <Show when={!choices.offered().includes(choice)}>
                <Badge tone="warning">{choices.flag()}</Badge>
              </Show>
            </Checkbox>
          )}
        </For>
      </div>
    </Loading>
  );
}

export function SingleChoice(props: { context: FieldContext; field: AnyField; label: string; value: unknown; valueOf: (name: string) => unknown; onChange: (value: string | undefined) => void }) {
  const choices = useChoices(props);
  const current = () => (typeof props.value === "string" ? props.value : "");
  const options = () => [
    ...(choices.from() || current() === "" ? [{ value: "", label: "None" }] : []),
    ...choices.offered().map((choice) => ({ value: choice, label: choices.label(choice) })),
    ...(current() !== "" && !choices.offered().includes(current()) ? [{ value: current(), label: `${choices.label(current())} (${choices.flag().toLowerCase()})` }] : []),
  ];
  return (
    <Loading fallback={<p class="cms-muted">Loading the choices…</p>}>
      <Select value={current()} onChange={(event) => props.onChange(event.currentTarget.value || undefined)} options={options()} />
    </Loading>
  );
}
