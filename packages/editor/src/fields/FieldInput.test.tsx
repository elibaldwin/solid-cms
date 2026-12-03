import { defineConfig, f } from "@cms/core";
import { ToastProvider } from "@cms/ui";
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { expect, test } from "vitest";
import type { EditorApi } from "../api";
import { EnvProvider, type EditorEnv } from "../shell/env";
import { FieldInput } from "./FieldInput";

test("DEF-1: a field left empty shows what the block draws then as its placeholder, a choice as an empty option", () => {
  const config = defineConfig({});
  const api = {} as EditorApi;
  const env = { config, api, basePath: "/admin", router: { link: (to: string) => ({ href: to, onClick: () => {} }) }, preference: () => undefined, setPreference: () => {} } as unknown as EditorEnv;
  const context = { config, api, issues: [] };
  const changes: unknown[] = [];
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(
    () => (
      <EnvProvider value={env}>
        <ToastProvider>
        <FieldInput context={context} field={f.text({ initial: "Sign up", placeholder: "Our data" })} label="Title" path="title" value={undefined} onChange={() => {}} />
        <FieldInput context={context} field={f.select(["dot", "line"], { initial: "dot", placeholder: "line" })} label="Separator" path="separatorType" value={undefined} onChange={(_, value) => changes.push(value)} />
        </ToastProvider>
      </EnvProvider>
    ),
    root,
  );
  flush();
  const text = root.querySelector("textarea")!;
  expect([text.value, text.placeholder]).toEqual(["", "Our data"]);
  const select = root.querySelector("select")!;
  expect([...select.options].map((option) => [option.value, option.text])).toEqual([["", "line"], ["dot", "dot"], ["line", "line"]]);
  expect(select.value).toBe("");
  select.value = "dot";
  select.dispatchEvent(new Event("change", { bubbles: true }));
  select.value = "";
  select.dispatchEvent(new Event("change", { bubbles: true }));
  expect(changes).toEqual(["dot", undefined]);
  dispose();
  root.remove();
});
