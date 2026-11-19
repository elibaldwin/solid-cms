import { expect, test } from "bun:test";
import { ConfigError, applyDefaults, defineConfig, f, page, type ComponentDef, type InferFields } from "../index";

const def = (name: string, slots: ComponentDef["slots"] = {}): ComponentDef => ({ name, mode: "static", props: {}, slots, impl: null });

test("defaults are applied recursively and explicit values win", () => {
  const fields = {
    title: f.text({ required: true }),
    showPrice: f.boolean({ default: true }),
    items: f.array(f.object({ label: f.text(), open: f.boolean({ default: false }) })),
  };
  expect(applyDefaults(fields, { title: "Hi", items: [{ label: "a" }, { label: "b", open: true }] })).toEqual({
    title: "Hi",
    showPrice: true,
    items: [
      { label: "a", open: false },
      { label: "b", open: true },
    ],
  });
});

test("field types are inferred, with optionality from required and default", () => {
  const fields = { title: f.text({ required: true }), size: f.select(["s", "m"], { default: "m" }), note: f.text() };
  const value: InferFields<typeof fields> = { title: "a", size: "s" };
  // @ts-expect-error a select only accepts its choices
  const bad: InferFields<typeof fields> = { title: "a", size: "xl" };
  expect([value, bad]).toHaveLength(2);
});

test("a config that names an unregistered component is rejected at load", () => {
  expect(() => defineConfig({ components: [def("Hero")], pages: [page("landing", { route: "/*path", allow: ["Hero", "Nope"] })] })).toThrow(
    ConfigError,
  );
  expect(() => defineConfig({ components: [def("Grid", { cells: { allow: ["Nope"] } })], pages: [] })).toThrow(ConfigError);
  expect(() => defineConfig({ components: [def("Hero"), def("Hero")], pages: [] })).toThrow(ConfigError);
});
