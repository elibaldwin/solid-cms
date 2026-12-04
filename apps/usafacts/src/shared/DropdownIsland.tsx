import { PageIsland } from "@cms/solid";
import type { JSX } from "@solidjs/web";
import { createUniqueId } from "solid-js";
import { islands } from "../islands";

/** A dropdown in markup that is otherwise static (the header's "More", a chart wrapper's downloads): an island over its summary and menu as static children (ISLAND-1). */
export function DropdownIsland(props: { class: string; from?: string; children: JSX.Element }): JSX.Element {
  const values = {
    get class() {
      return props.class;
    },
    get from() {
      return props.from;
    },
  };
  return (
    <PageIsland id={`uf-dropdown-${createUniqueId()}`} type="Dropdown" impl={islands.Dropdown as never} props={values}>
      {props.children}
    </PageIsland>
  );
}
