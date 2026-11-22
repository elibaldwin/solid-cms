import type { SkeletonHeight } from "../answer/flourish";
import FlourishFrame from "./FlourishFrame";

/** A Flourish visualisation by its id (CHART-6), through Flourish's public embed: no key, and no Live API. */
export default function Flourish(props: { idInput?: number; skeletonHeight?: SkeletonHeight; id?: string; class?: string }) {
  return <FlourishFrame flourishId={props.idInput} type="visualisation" skeletonHeight={props.skeletonHeight} id={props.id} class={props.class} />;
}
