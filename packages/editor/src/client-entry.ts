// The published site's client entry (ONE-2): it hydrates the app's islands, which the cmsEditor() plugin resolves.
// oxlint-disable-next-line typescript/triple-slash-reference -- an ambient module declaration, which an import can't bring in
/// <reference path="./virtual.d.ts" />
import { hydrateIslands } from "@cms/solid/islands";
import { islands } from "virtual:cms-islands";

hydrateIslands(islands);
