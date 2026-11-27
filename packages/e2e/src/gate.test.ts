import { expect, test } from "bun:test";
import { planCheck } from "../../../scripts/check";
import { withDependents, workspaceOf, type Workspace } from "../../../scripts/workspace";

// An invented workspace: core under everything, ui and editor on it, a leaf plugin, two apps and a tool nothing depends on.
const tree: Workspace[] = [
  { name: "@x/core", dir: "packages/core", deps: [], scripts: { test: "t" } },
  { name: "@x/ui", dir: "packages/ui", deps: [], scripts: { test: "t" } },
  { name: "@x/editor", dir: "packages/editor", deps: ["@x/core", "@x/ui"], scripts: { test: "t" } },
  { name: "@x/plugin", dir: "packages/plugin", deps: ["@x/core"], scripts: { test: "t" } },
  { name: "@x/e2e", dir: "packages/e2e", deps: ["@x/editor"], scripts: { test: "t" } },
  { name: "@x/tool", dir: "packages/tool", deps: [], scripts: { test: "t" } },
  { name: "reference", dir: "apps/reference", deps: ["@x/editor", "@x/e2e"], scripts: { test: "t", e2e: "p" } },
  { name: "shop", dir: "apps/shop", deps: ["@x/editor", "@x/plugin", "@x/e2e"], scripts: { test: "t", e2e: "p" } },
];

test("GATE-3: a file belongs to the workspace whose folder holds it, and not to one whose name it starts with", () => {
  expect(workspaceOf(tree, "packages/core/src/a.ts")?.name).toBe("@x/core");
  expect(workspaceOf([...tree, { name: "@x/core-extra", dir: "packages/core-extra", deps: [], scripts: {} }], "packages/core-extra/a.ts")?.name).toBe("@x/core-extra");
  expect(workspaceOf(tree, "docs/PROGRESS.md")).toBeUndefined();
});

test("GATE-3: the dependents' closure follows dependencies through packages that don't change", () => {
  expect([...withDependents(tree, ["@x/ui"])].sort()).toEqual(["@x/e2e", "@x/editor", "@x/ui", "reference", "shop"]);
  expect([...withDependents(tree, ["@x/plugin"])].sort()).toEqual(["@x/plugin", "shop"]);
  expect([...withDependents(tree, ["shop"])]).toEqual(["shop"]);
});

test("GATE-3: a change in one app runs that app's unit tests and its browser tests on the dev build, nothing else", () => {
  const plan = planCheck(tree, ["apps/shop/src/page.tsx", "apps/shop/e2e/site.spec.ts"]);
  expect(plan).toMatchObject({ typecheck: true, lint: true, unit: ["apps/shop"], browser: ["apps/shop"] });
  expect(plan.skipped).toContain("apps/reference's browser tests");
});

test("GATE-3: a change in a shared package runs its tests, its dependents' unit tests, and the reference app's browser tests", () => {
  expect(planCheck(tree, ["packages/ui/src/Button.tsx"])).toMatchObject({ unit: ["packages/ui", "packages/editor", "packages/e2e", "apps/reference", "apps/shop"], browser: ["apps/reference"] });
  // A leaf package that only one app uses: still the reference app's browser tests, which test the platform.
  expect(planCheck(tree, ["packages/plugin/src/index.ts"])).toMatchObject({ unit: ["packages/plugin", "apps/shop"], browser: ["apps/reference"] });
});

test("GATE-3: docs and QA files run lint only; a package nothing depends on runs its own tests and no app's", () => {
  expect(planCheck(tree, ["docs/PROGRESS.md", "qa/flows.json", "README.md"])).toMatchObject({ typecheck: false, lint: true, unit: [], browser: [] });
  expect(planCheck(tree, ["packages/tool/src/cli.ts", "docs/FINDINGS.md"])).toMatchObject({ typecheck: true, unit: ["packages/tool"], browser: [] });
  expect(planCheck(tree, [])).toMatchObject({ typecheck: false, lint: false, unit: [], browser: [] });
});

test("GATE-3: a workspace marked checkAlways runs its unit tests on any change, docs and QA files too", () => {
  const marked = tree.map((workspace) => (workspace.dir === "packages/ui" || workspace.dir === "packages/tool" ? { ...workspace, checkAlways: true } : workspace));
  expect(planCheck(marked, ["apps/shop/src/page.tsx"])).toMatchObject({ unit: ["packages/ui", "packages/tool", "apps/shop"], browser: ["apps/shop"] });
  expect(planCheck(marked, ["qa/flows.json"])).toMatchObject({ typecheck: false, unit: ["packages/ui", "packages/tool"], browser: [] });
  expect(planCheck(marked, [])).toMatchObject({ unit: [] });
});

test("GATE-3: the workspaces marked checkAlways are read from their package.json, and each has unit tests", async () => {
  const { readWorkspaces } = await import("../../../scripts/workspace");
  const { root } = await import("../../../scripts/docker");
  const marked = readWorkspaces(root).filter((workspace) => workspace.checkAlways);
  expect(marked.map((workspace) => workspace.dir)).toContain("packages/ui");
  expect(marked.filter((workspace) => !workspace.scripts.test)).toEqual([]);
});

test("GATE-3: verify's own scripts count as the e2e package; a root file every package reads runs every unit test", () => {
  expect(planCheck(tree, ["scripts/run.ts"])).toMatchObject({ unit: ["packages/e2e", "apps/reference", "apps/shop"], browser: ["apps/reference"] });
  const root = planCheck(tree, ["tsconfig.base.json"]);
  expect(root.unit).toHaveLength(tree.length);
  expect(root.browser).toEqual(["apps/reference"]);
  expect(root.reasons.join("\n")).toContain("tsconfig.base.json");
});
