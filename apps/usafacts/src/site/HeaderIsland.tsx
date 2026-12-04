import { PageIsland } from "@cms/solid";
import type { JSX } from "@solidjs/web";
import { islands } from "../islands";
import { part } from "../measuring/fidelity";

/** The site's header as an island over its content as static children (ISLAND-1), so its markup is sent once. */
export function HeaderIsland(props: { children: JSX.Element }): JSX.Element {
  const values = {
    get part() {
      return part("header")["data-fid-part"];
    },
  };
  return (
    <PageIsland id="uf-header" type="HeaderScroll" impl={islands.HeaderScroll as never} props={values}>
      {props.children}
    </PageIsland>
  );
}
