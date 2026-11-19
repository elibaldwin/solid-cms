import { vars } from "../vars";
/** Empty space of a size from the spacing scale. */
export default function Spacer(props: { size?: string; class?: string }) {
  return <div class={["cms-spacer", props.class]} style={vars({ "--cms-size": props.size })} aria-hidden="true" />;
}
