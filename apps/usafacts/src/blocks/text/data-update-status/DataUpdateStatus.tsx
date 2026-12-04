import { Show } from "solid-js";
import { isoDate, updatedText } from "../../../components/answer/dates";
import { Icon } from "../../../icons/Icon";
import { part } from "../../../measuring/fidelity";

export const STATUS: Readonly<Record<string, string>> = {
  UPDATING_WEEKLY: "Refreshed weekly",
  UPDATING_MONTHLY: "Refreshed monthly",
  UPDATING_QUARTERLY: "Refreshed quarterly",
  UPDATING_ANNUALLY: "Refreshed annually",
  UPDATING_INTERMITTENTLY: "Refreshed intermittently",
  NOT_UPDATING_GOVERNMENT_NOT_UPDATING: "The government is not currently updating this data source",
  NOT_UPDATING_ONE_SOURCE: "The government is not currently updating at least one source on this page",
};

/** How often the page's data is refreshed, and when it last was. The answer page's shell draws the first one beside the page. */
export function UpdateStatus(props: { dataUpdateStatusKey?: string; dateUpdated?: string }) {
  const message = () => STATUS[props.dataUpdateStatusKey ?? ""];
  const stopped = () => props.dataUpdateStatusKey?.startsWith("NOT_UPDATING");
  return (
    <Show when={message()}>
      <div class="uf-update-status" data-stopped={stopped() ? "" : undefined}>
        <span class="uf-update-icon" aria-hidden="true">
          <Icon name={stopped() ? "alert" : "refreshed-data"} />
        </span>
        <span class="uf-update-text body-sm">
          <Show when={updatedText(props.dateUpdated)} fallback={<span>{message()}</span>}>
            {(text) => (
              <>
                <time datetime={isoDate(props.dateUpdated)}>{text()}</time>
                <span class="uf-update-cadence headlines-s">{message()}</span>
              </>
            )}
          </Show>
        </span>
      </div>
    </Show>
  );
}

/** On a page with a banner, the first update status stands beside the page from lg up (SHELL-2, answer.css). */
export default function DataUpdateStatus(props: { dataUpdateStatusKey?: string; dateUpdated?: string; id?: string; class?: string }) {
  return (
    // The date rail is the grid item, as live's part is (its padding, and beside the page from lg its rows).
    <div id={props.id} class={["uf-status", props.class]} {...part("date-rail")}>
      <UpdateStatus dataUpdateStatusKey={props.dataUpdateStatusKey} dateUpdated={props.dateUpdated} />
    </div>
  );
}
