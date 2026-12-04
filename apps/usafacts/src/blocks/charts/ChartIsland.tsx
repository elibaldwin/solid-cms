import { PageIsland } from "@cms/solid";
import type { JSX } from "@solidjs/web";
import { createUniqueId } from "solid-js";
import { islands } from "../../islands";
import type { PickedChart } from "./featured";

/** A picked chart scaled into a card, as an island inside a card that is otherwise static (SPOT-1). */
export function ChartIsland(props: { chart: PickedChart; class?: string }): JSX.Element {
  const values = {
    get chart() {
      return props.chart;
    },
    get class() {
      return props.class;
    },
  };
  return <PageIsland id={`uf-chart-${createUniqueId()}`} type="ScaledChart" impl={islands.ScaledChart as never} props={values} />;
}
