import FlourishFrame from "./FlourishFrame";

/** Flourish Embed (CHART-6): a visualisation or a story by its id, through Flourish's public embed. */
export default function FlourishEmbed(props: { flourishId?: string; flourishType?: string; id?: string; class?: string }) {
  return <FlourishFrame flourishId={props.flourishId} type={props.flourishType} id={props.id} class={props.class} />;
}
