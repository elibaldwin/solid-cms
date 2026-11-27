import { lazy } from "solid-js";

/** The diff view, fetched the first time it is opened: the editor loads nothing for it before then (DIFF-1, AUTHOR-2). */
export const DiffView = lazy(() => import("./DiffView").then((module) => ({ default: module.DiffView })));
