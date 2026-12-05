import { isServer } from "@solidjs/web";
import { createMemo, Loading } from "solid-js";

/** A block that takes its time when the server draws its page (ADMIT-1's test): its page holds a turn to be drawn. */
export default function Slow(props: { ms?: number; id?: string; class?: string }) {
  const drawn = createMemo(() => {
    const wait = props.ms ?? 1000;
    return isServer ? new Promise<string>((done) => setTimeout(() => done("drawn"), wait)) : "drawn";
  });
  return (
    <Loading>
      <p id={props.id} class={props.class}>
        This block waits {props.ms ?? 1000} ms before its page is {drawn()}.
      </p>
    </Loading>
  );
}
