import type { ImageAsset } from "@cms/solid/image";
import { createContext, useContext } from "solid-js";

/** What a chart inside a wrapper knows of it: its title, and the image of the chart, for when the chart can't be drawn. */
export const ChartContext = createContext<{ title?: string; image?: ImageAsset }>({});
export const useChart = () => useContext(ChartContext);
