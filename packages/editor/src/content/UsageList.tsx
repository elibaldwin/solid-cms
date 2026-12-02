import { FRAGMENT_TYPE, PAGE_TYPE_COLUMN, USES_COLUMN, type FilterCondition } from "@cms/core";
import { Icon } from "@cms/ui";
import { Link2, List } from "@cms/ui/icons";
import { For, Show } from "solid-js";
import type { Usage, UsageSummary } from "../api";
import { useEnv } from "../shell/env";
import { typeLabel, typeListLabel, usagePlace } from "../shell/labels";
import { defaultView, writeView } from "./view";

/** What references an entry: each by its name, with a link to it, its type and where in it. Never an id. */
export function UsageList(props: { usages: Usage[]; empty?: string; label?: string }) {
  const env = useEnv();
  const url = (usage: Usage) =>
    env.config.pages.has(usage.type)
      ? `${env.basePath}/pages/${encodeURIComponent(usage.id)}`
      : usage.type === FRAGMENT_TYPE
        ? `${env.basePath}/fragments/${encodeURIComponent(usage.id)}`
        : `${env.basePath}/content/${usage.type}/${encodeURIComponent(usage.id)}`;
  return (
    <ul class="cms-rows" aria-label={props.label}>
      <For each={props.usages} fallback={props.empty ? <li class="cms-muted">{props.empty}</li> : undefined}>
        {(usage) => (
          <li>
            <Icon icon={Link2} class="cms-muted" />
            <span>
              <a class="cms-table-primary" {...env.router.link(url(usage))}>
                {usage.label}
              </a>
              <span class="cms-muted">
                {" "}
                · {typeLabel(env.config, usage.type)} › {usagePlace(env.config, usage)}
                {usage.stage === "draft" ? " (draft)" : ""}
              </span>
            </span>
          </li>
        )}
      </For>
    </ul>
  );
}

/**
 * What refers to an entry, "Referenced by" (USED-1, USED-3). Five or fewer are named, as UsageList names them; more are a line for each type
 * with its count, which opens that type's list showing the entries that use this one, to be filtered further.
 */
export function WhereUsed(props: { id: string; usage: UsageSummary; empty?: string; label?: string }) {
  const env = useEnv();
  const href = (type: string) => {
    const uses: FilterCondition = { column: USES_COLUMN, op: "anyOf", value: [props.id] };
    if (env.config.pages.has(type)) return `${env.basePath}${writeView({ ...defaultView(), filter: { match: "all", items: [{ column: PAGE_TYPE_COLUMN, op: "anyOf", value: [type] }, uses] } })}`;
    return `${env.basePath}/content/${type}${writeView({ ...defaultView(), filter: { match: "all", items: [uses] } })}`;
  };
  return (
    <Show when={props.usage.usages.length === 0 && props.usage.total > 0} fallback={<UsageList usages={props.usage.usages} empty={props.empty} label={props.label} />}>
      <ul class="cms-rows" aria-label={props.label}>
        <For each={props.usage.byType}>
          {(line) => (
            <li>
              <Icon icon={List} class="cms-muted" />
              <a class="cms-table-primary" {...env.router.link(href(line.type))}>
                {`${typeListLabel(env.config, line.type)} (${line.count.toLocaleString("en-US")})`}
              </a>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}
