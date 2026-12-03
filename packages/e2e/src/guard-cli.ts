#!/usr/bin/env bun
import { join, resolve } from "node:path";
import { guard } from "./guard";
import { runs } from "./runs";

// GUARD-1: "cms-guard <run> [arguments]" starts a run from runs.ts with its limits; what follows the run's name is given
// to its command.
const root = resolve(import.meta.dir, "../../..");
const [name, ...rest] = process.argv.slice(2);
const run = name ? runs[name] : undefined;
if (!name || !run) {
  console.error(`Give a run to start: ${Object.keys(runs).join(", ")}.`);
  process.exit(2);
}
const cmd = run.cmd[0] === "sh" ? [...run.cmd.slice(0, -1), `${run.cmd.at(-1)}${rest.map((each) => ` ${JSON.stringify(each)}`).join("")}`] : [...run.cmd, ...rest];
const result = await guard({ name, limits: run, cmd, cwd: join(root, run.cwd ?? "") });
process.exit(result.code);
