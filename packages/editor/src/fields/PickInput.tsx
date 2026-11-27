import { fieldsOf, isRef, type AnyField, type PickRule } from "@cms/core";
import { Select } from "@cms/ui";
import { Loading, createMemo } from "solid-js";
import type { EditorApi } from "../api";
import type { FieldContext } from "./FieldInput";

/** The fields an entry's choice copies, by this object's field: the entry's value of each. */
const copiedFrom = (api: EditorApi, copies: readonly (readonly [string, string])[], id: string) =>
  Promise.all(copies.map(async ([mine, theirs]) => [mine, (await api.choicesFrom([id], theirs))[0]] as const));

/**
 * An object edited as one choice among its reference's entries (INPUT-6): choosing one stores the reference and copies
 * the entry's fields the rule names beside it. A value holding only the copied fields, as imported ones may, shows the
 * entry they match.
 */
export function PickInput(props: { context: FieldContext; field: AnyField; rule: PickRule; label: string; value: Record<string, unknown> | undefined; onChange: (value: Record<string, unknown> | undefined) => void }) {
  const target = () => {
    const ref = fieldsOf(props.field)?.[props.rule.ref];
    return ref && isRef(ref) ? [...ref.targets] : [];
  };
  const copies = () => Object.entries(props.rule.copy ?? {});
  const candidates = createMemo(() => props.context.api.searchEntries(target(), ""));
  const chosen = createMemo(async () => {
    const value = props.value;
    const held = value?.[props.rule.ref];
    if (typeof held === "string" && held !== "") return held;
    const pairs = copies();
    const list = candidates();
    const api = props.context.api;
    if (!value || pairs.length === 0) return "";
    const wanted = new Map(pairs.map(([mine]) => [mine, value[mine]]));
    for (const candidate of list) {
      const values = await copiedFrom(api, pairs, candidate.id);
      if (values.every(([mine, each]) => each !== undefined && wanted.get(mine) === each)) return candidate.id;
    }
    return "";
  });
  const choose = async (id: string) => {
    if (id === "") return props.onChange(undefined);
    const value = props.value;
    const ref = props.rule.ref;
    const copied = await copiedFrom(props.context.api, copies(), id);
    props.onChange({ ...value, [ref]: id, ...Object.fromEntries(copied) });
  };
  return (
    <Loading fallback={<p class="cms-muted">Loading the choices…</p>}>
      <Select
        aria-label={props.label}
        value={chosen()}
        onChange={(event) => void choose(event.currentTarget.value)}
        options={[{ value: "", label: "None" }, ...candidates().map((candidate) => ({ value: candidate.id, label: candidate.label }))]}
      />
    </Loading>
  );
}
