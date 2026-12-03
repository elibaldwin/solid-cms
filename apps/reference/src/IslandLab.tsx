import { PageIsland, shared } from "@cms/solid";
import { For } from "solid-js";
import { islands } from "./islands";

const NAMES = ["Alder", "Ash", "Aspen", "Beech", "Birch", "Box", "Cedar", "Cherry", "Chestnut", "Cypress", "Elder", "Elm", "Fir", "Hawthorn", "Hazel", "Hemlock", "Holly", "Hornbeam", "Juniper", "Larch", "Lime", "Maple", "Oak", "Olive", "Pear", "Pine", "Plane", "Poplar", "Redwood", "Rowan", "Spruce", "Sycamore", "Walnut", "Willow", "Yew", "Acacia", "Baobab", "Banyan", "Eucalyptus", "Magnolia"];

/** Two page islands given one list of names the page holds once, one of them over static children (ISLAND-1, ISLAND-2). */
export default function IslandLab() {
  return (
    <section class="island-lab">
      <h1>Trees</h1>
      <PageIsland id="lab-filter" type="LabFilter" impl={islands.LabFilter as never} props={{ names: shared("lab-names", NAMES) }}>
        <ul class="lab-static">
          <For each={NAMES.slice(0, 5)}>{(name) => <li>{name}</li>}</For>
        </ul>
      </PageIsland>
      <PageIsland id="lab-count" type="LabCount" impl={islands.LabCount as never} props={{ names: shared("lab-names", NAMES) }} />
    </section>
  );
}
