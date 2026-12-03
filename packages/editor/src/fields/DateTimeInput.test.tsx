import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, test } from "vitest";
import { DateTimeInput } from "./DateTimeInput";

// The package's test script runs in New York's zone.
test("TZ-1 and TZ-4: a date and time shows and takes the editor's own time, names its zone, and says the day the site shows where it differs", () => {
  const [value, setValue] = createSignal<string | undefined>("2026-12-02T06:30:00.000Z");
  let taken: string | undefined;
  const root = document.createElement("div");
  document.body.append(root);
  const dispose = render(() => <DateTimeInput value={value()} zone="America/Los_Angeles" onChange={(next) => setValue((taken = next))} />, root);
  flush();
  const input = root.querySelector("input")!;
  const notes = () => [...root.querySelectorAll("p")].map((each) => each.textContent);
  expect(input.value).toBe("2026-12-02T01:30");
  expect(notes()).toEqual(["Eastern time (UTC−5)", "The site will show December 1, 2026."]);
  input.value = "2026-07-04T09:00";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
  expect(taken).toBe("2026-07-04T13:00:00.000Z");
  expect(notes()).toEqual(["Eastern time (UTC−4)"]);
  dispose();
  root.remove();
});
