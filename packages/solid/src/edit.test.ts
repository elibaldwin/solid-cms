import { afterEach, expect, test } from "vitest";
import { editable, setEditing } from "./edit";

afterEach(() => setEditing(false));

test("EDIT-6: the inline-editing marker is nothing unless the editor preview turned it on", () => {
  expect(editable("title")).toBeUndefined();
  setEditing(true);
  expect(editable("title")).toBe("title");
});
