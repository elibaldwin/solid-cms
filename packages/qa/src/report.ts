import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { openStore } from "./store";
import { KINDS, SEVERITIES, type Comment, type Flow } from "./types";

const KIND_TITLES = { bug: "Bug", ux: "UX", idea: "Idea", question: "Question" } as const;
const SEVERITY_ORDER = [...SEVERITIES].reverse();

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

function renderComment(comment: Comment, index: number): string {
  const { context } = comment;
  const element = context.element
    ? `\`${context.element.selector}\`${context.element.text ? ` ("${context.element.text.slice(0, 80)}")` : ""}${context.element.frame ? ` in the frame \`${context.element.frame}\`` : ""}`
    : "none, a note on the page";
  const screen = context.screen ? [context.screen.name, ...Object.entries(context.screen.params ?? {}).map(([key, value]) => `${key} ${value}`)].join(", ") : "unknown";
  const viewport = context.viewport ? `${context.viewport.width}×${context.viewport.height} at ${context.viewport.devicePixelRatio}x` : "unknown";
  const scheme = context.scheme ? `${context.scheme.shown ?? context.scheme.colorScheme ?? "normal"} (the system prefers ${context.scheme.prefers})` : "unknown";
  const logs = context.logs ?? [];
  const lines = [
    `**${index}.** ${comment.text.trim().replace(/\n/g, "\n   ") || "(no text)"}`,
    "",
    `- URL: <${context.url}>`,
    `- Screen: ${screen}`,
    `- Element: ${element}`,
    `- Viewport: ${viewport}; scheme ${scheme}`,
    `- Left: ${comment.createdAt}${comment.history.length > 0 ? `, edited ${comment.history.length} time${comment.history.length === 1 ? "" : "s"}` : ""} (id ${comment.id})`,
  ];
  if (logs.length > 0) lines.push(`- Logs (${logs.length}):`, "", "  ~~~text", ...logs.map((entry) => `  ${entry.level}${entry.frame ? " (frame)" : ""}: ${entry.message.replace(/\n/g, "\n  ")}`), "  ~~~");
  else lines.push("- Logs: none");
  if (comment.images.length > 0) lines.push("", ...comment.images.map((name) => `![${name}](images/${name})`));
  return lines.join("\n");
}

/** The round's comments for triage: by app, then flow, then kind and severity. */
export function renderReport(round: number, comments: Comment[], flows: Flow[]): string {
  const out = [`# QA round ${round}`, "", `${comments.length} comment${comments.length === 1 ? "" : "s"}.`];
  const flowOrder = (id: string) => (id === "" ? Number.MAX_SAFE_INTEGER : flows.findIndex((flow) => flow.id === id) + 1 || Number.MAX_SAFE_INTEGER - 1);
  for (const [app, ofApp] of [...groupBy(comments, (comment) => comment.app)].sort(([a], [b]) => a.localeCompare(b))) {
    out.push("", `## ${app}`);
    for (const [flowId, ofFlow] of [...groupBy(ofApp, (comment) => comment.flow ?? "")].sort(([a], [b]) => flowOrder(a) - flowOrder(b))) {
      out.push("", `### ${flowId ? (flows.find((flow) => flow.id === flowId)?.title ?? flowId) : "No flow"}`);
      const rank = (comment: Comment) => KINDS.indexOf(comment.kind) * 10 + (comment.severity ? SEVERITY_ORDER.indexOf(comment.severity) : SEVERITY_ORDER.length);
      const sorted = [...ofFlow].sort((a, b) => rank(a) - rank(b));
      let index = 0;
      for (const [heading, group] of groupBy(sorted, (comment) => `${KIND_TITLES[comment.kind]} · ${comment.severity ?? "no severity"}`)) {
        out.push("", `#### ${heading}`);
        for (const comment of group) out.push("", renderComment(comment, ++index));
      }
    }
  }
  return `${out.join("\n")}\n`;
}

/** Writes qa/round-<n>/report.md and returns its path. */
export async function writeReport(qaDir: string, round: number): Promise<string> {
  const store = openStore(join(qaDir, `round-${round}`));
  const flowsFile = join(qaDir, "flows.json");
  const flows = existsSync(flowsFile) ? ((JSON.parse(await readFile(flowsFile, "utf8")) as { flows?: Flow[] }).flows ?? []) : [];
  const path = join(store.dir, "report.md");
  await writeFile(path, renderReport(round, await store.list(), flows));
  return path;
}
