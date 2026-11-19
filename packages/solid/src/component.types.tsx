import { f } from "@cms/core";
import type { JSX } from "@solidjs/web";
import { component } from "./component";

// Type-level fixture for MODEL-2: tsc fails if a component's props and its schema disagree.

const Card = (props: { title: string; count?: number; class?: string }) => (
  <p class={props.class}>
    {props.title}
    {props.count}
  </p>
);
const Shell = (props: { children: JSX.Element }) => <div>{props.children}</div>;

export const agreeing = [
  component(Card, { name: "Card", mode: "static", props: { title: f.text({ required: true }), count: f.number() } }),
  component(Card, { name: "Card", mode: "static", props: { title: f.text({ default: "Untitled" }) } }),
  component(Shell, { name: "Shell", mode: "static", props: {}, slots: { children: {} } }),
];

export const disagreeing = [
  // @ts-expect-error the schema says number where the component takes a string
  component(Card, { name: "Card", mode: "static", props: { title: f.number({ required: true }) } }),
  // @ts-expect-error the component requires a title that the schema lets be absent
  component(Card, { name: "Card", mode: "static", props: { title: f.text() } }),
  // @ts-expect-error the component requires a prop the schema does not declare
  component(Card, { name: "Card", mode: "static", props: {} }),
  // @ts-expect-error the component expects a slot the schema does not declare
  component(Shell, { name: "Shell", mode: "static", props: {} }),
];
