import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** A package or app of the workspace, and the workspace packages it depends on. */
export interface Workspace {
  name: string;
  /** Relative to the repository root: "packages/core". */
  dir: string;
  deps: string[];
  scripts: Record<string, string>;
  /** Its unit tests run on every check, whatever changed (`"checkAlways": true` in its package.json). */
  checkAlways?: boolean;
}

/** Every package and app, and the infrastructure's draft (infra/), from their package.json files. */
export function readWorkspaces(root: string): Workspace[] {
  return [...["packages", "apps"].flatMap((parent) => readdirSync(join(root, parent)).map((name) => `${parent}/${name}`)), "infra"]
    .filter((dir) => existsSync(join(root, dir, "package.json")))
    .map((dir) => {
      const json = JSON.parse(readFileSync(join(root, dir, "package.json"), "utf8")) as { name: string; checkAlways?: boolean; scripts?: Record<string, string>; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      return { name: json.name, dir, deps: Object.keys({ ...json.dependencies, ...json.devDependencies }), scripts: json.scripts ?? {}, ...(json.checkAlways ? { checkAlways: true } : {}) };
    })
    .map((workspace, _, all) => ({ ...workspace, deps: workspace.deps.filter((dep) => all.some((other) => other.name === dep)) }));
}

/** The workspace a file belongs to, or undefined for a file outside every package and app (docs, scripts, the root). */
export function workspaceOf(workspaces: readonly Workspace[], path: string): Workspace | undefined {
  return workspaces.find((workspace) => path === workspace.dir || path.startsWith(`${workspace.dir}/`));
}

/** The named workspaces and every workspace that depends on one of them, directly or not. */
export function withDependents(workspaces: readonly Workspace[], names: Iterable<string>): Set<string> {
  const found = new Set(names);
  for (let grew = true; grew; ) {
    grew = false;
    for (const workspace of workspaces) {
      if (!found.has(workspace.name) && workspace.deps.some((dep) => found.has(dep))) {
        found.add(workspace.name);
        grew = true;
      }
    }
  }
  return found;
}
