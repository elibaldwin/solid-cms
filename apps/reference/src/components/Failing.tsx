import { isServer } from "@solidjs/web";

/** A block that fails when the server draws its page (FAIL-1's test). The editor's preview draws it in the browser. */
export default function Failing(props: { id?: string; class?: string }) {
  if (isServer) throw new Error("This block always fails on the server");
  return (
    <p id={props.id} class={props.class}>
      This block fails when its page is drawn on the server.
    </p>
  );
}
