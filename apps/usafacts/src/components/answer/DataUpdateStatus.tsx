import { Show } from "solid-js";
import { isoDate, updatedText } from "./dates";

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
          <Show
            when={stopped()}
            fallback={
              <svg viewBox="0 0 24 24">
                <path d="M19 12a7 7 0 1 1-2.05-4.95M19 4.5V8h-3.5" />
              </svg>
            }
          >
            <svg viewBox="0 0 24 24">
              <path d="M12 4 21 20H3Z M12 10v4.5 M12 17v.5" />
            </svg>
          </Show>
        </span>
        <span class="uf-update-text">
          <Show when={updatedText(props.dateUpdated)} fallback={<span>{message()}</span>}>
            {(text) => (
              <>
                <time datetime={isoDate(props.dateUpdated)}>{text()}</time>
                <span class="uf-update-cadence">{message()}</span>
              </>
            )}
          </Show>
        </span>
      </div>
    </Show>
  );
}

/** On a page with a banner, the first update status stands beside the page from lg up (SHELL-2, answer.css). */
export default function DataUpdateStatus(props: { dataUpdateStatusKey?: string; dateUpdated?: string }) {
  return (
    <div class="uf-status">
      <UpdateStatus dataUpdateStatusKey={props.dataUpdateStatusKey} dateUpdated={props.dateUpdated} />
    </div>
  );
}
