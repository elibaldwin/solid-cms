import { FRAGMENT_TYPE } from "@cms/core";
import { Icon } from "@cms/ui";
import { Link2 } from "@cms/ui/icons";
import { For } from "solid-js";
import type { LoadedEntry } from "../api";
import { useEnv } from "../shell/env";
import { typeLabel, usagePlace } from "../shell/labels";

/** What references an entry: each by its name, with a link to it, its type and where in it. Never an id. */
export function UsageList(props: { usages: LoadedEntry["usages"]; empty?: string; label?: string }) {
  const env = useEnv();
  const url = (usage: LoadedEntry["usages"][number]) =>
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
