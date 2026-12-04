import { f } from "@cms/core";
import { component } from "@cms/solid";
import { islands } from "../../../islands";

export const counter = component(islands.Counter, {
  name: "Counter",
  mode: "interactive",
  group: "Not registered",
  props: {
    initialCount: f.number(),
    initialValue: f.number(),
  },
});
