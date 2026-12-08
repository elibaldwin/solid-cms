import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { readWorkspaces } from "../../scripts/workspace";
import { ROLES } from "./roles";

const infra = join(import.meta.dirname, "..");
const root = join(infra, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const filesIn = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesIn(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`]));

describe("INFRA-1 and INFRA-3", () => {
  test("INFRA-1: infra/ is a workspace of its own that check typechecks, lints and tests, on Azure's native provider and Cloudflare's", () => {
    const workspace = readWorkspaces(root).find((each) => each.dir === "infra");
    expect(workspace?.scripts).toMatchObject({ typecheck: "tsc --noEmit", test: "vitest run" });
    expect((JSON.parse(read("package.json")) as { scripts: { lint: string } }).scripts.lint.split(" ")).toContain("infra");
    expect(Object.keys((JSON.parse(read("infra/package.json")) as { dependencies: object }).dependencies)).toEqual(expect.arrayContaining(["@pulumi/azure-native", "@pulumi/cloudflare", "@pulumi/pulumi"]));
    expect(read("infra/Pulumi.yaml")).toContain("main: src/main.ts");
  });

  test("INFRA-3: committed stack settings hold placeholders only, and a filled-in one is ignored by git", () => {
    const examples = filesIn("infra/stacks");
    expect(examples.length).toBe(3);
    for (const path of examples) {
      for (const line of read(path).split("\n")) {
        const value = /^\s+(?:- |[\w:-]+: )(.+)$/.exec(line)?.[1];
        if (!value) continue;
        expect(value, `${path}: ${line.trim()}`).toMatch(/^(<[^>]+>|shared|prod|nonprod)$/);
      }
    }
    expect(read(".gitignore").split("\n")).toContain("/infra/Pulumi.*.yaml");
  });

  test("INFRA-3: the program and its scripts name no account: no id but Azure's built-in roles, and no host but Azure's and GitHub's own", () => {
    const allowedIds = new Set<string>(Object.values(ROLES));
    // Pulumi's own addresses aside: the token exchange's audience, and the state container's name in "azblob://state".
    const allowedHosts = /^(AzureADTokenExchange|state|token\.actions\.githubusercontent\.com|[\w.-]*\.example|private\.postgres\.database\.azure\.com|[\w.-]*vault\.azure\.net)$/;
    const seen = new Set<string>();
    for (const path of [...filesIn("infra/src"), ...filesIn("infra/scripts"), "infra/Pulumi.yaml"].filter((each) => !each.includes("__snapshots__"))) {
      const text = read(path);
      for (const id of text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? []) expect(allowedIds.has(id), `${path}: ${id}`).toBe(true);
      const hosts = [
        ...[...text.matchAll(/:\/\/(?:[^\s@/]+@)?([^\s/"'`$?:]+)/g)].map((match) => match[1]),
        ...[...text.matchAll(/["'`]([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|dev|app))["'`]/gi)].map((match) => match[1]),
      ];
      for (const host of hosts) {
        seen.add(host!);
        expect(host, path).toMatch(allowedHosts);
      }
    }
    expect(seen).toContain("token.actions.githubusercontent.com");
    expect(seen).toContain("site.example");
  });
});
