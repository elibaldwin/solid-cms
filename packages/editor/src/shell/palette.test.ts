import { describe, expect, test } from "vitest";
import { ranked, type Command } from "./CommandPalette";

const command = (label: string, detail?: string): Command => ({ id: label, label, group: "Go to", ...(detail ? { detail } : {}), run: () => undefined });

describe("RANK-1: the palette lists the best match first", () => {
  const commands = [
    command("Viz lab archive", "/viz-lab/archive"),
    command("A lab for every viz", "/a-lab"),
    command("Charts", "/viz-lab/charts"),
    command("The Viz Lab", "/viz-lab"),
    command("Labs of the vizier", "/vizier"),
    command("Viz lab", "/viz"),
  ];
  test("the title that is the words (a leading “the” aside), then one starting with them, then a word starting with each, then the rest, then the address", () => {
    expect(ranked(commands, "viz lab").map((each) => each.label)).toEqual(["The Viz Lab", "Viz lab", "Viz lab archive", "A lab for every viz", "Labs of the vizier", "Charts"]);
  });
  test("the words in any case and spacing; nothing typed keeps the order", () => {
    expect(ranked(commands, "  THE   viz LAB ")[0]?.label).toBe("The Viz Lab");
    expect(ranked(commands, "").map((each) => each.label)).toEqual(commands.map((each) => each.label));
  });
});
