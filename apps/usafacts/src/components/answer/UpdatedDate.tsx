import { Show } from "solid-js";
import { isoDate } from "./dates";
import { useShell } from "./shell";

const longDate = (date: string | undefined) => {
  const at = date ? new Date(date) : undefined;
  return at && !Number.isNaN(at.getTime()) ? new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(at) : undefined;
};

/** When the page's data was last updated: the page's own date, else its newest dataset's. With neither, nothing. */
export default function UpdatedDate(props: { showIcon?: boolean; id?: string; class?: string }) {
  const shell = useShell();
  return (
    <Show when={longDate(shell.updated)}>
      {(text) => (
        <div id={props.id} class={["uf-updated-date body-md", props.class]}>
          <Show when={props.showIcon}>
            <span class="uf-update-icon" aria-hidden="true" />
          </Show>
          <span>
            Data updated <time datetime={isoDate(shell.updated)}>{text()}</time>
          </span>
        </div>
      )}
    </Show>
  );
}
