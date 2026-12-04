import { validateBlocks, type Block, type RegionDef } from "@cms/core";
import type { RichEditor } from "@cms/richtext";
import { Button, Skeleton } from "@cms/ui";
import { FileDiff } from "@cms/ui/icons";
import { canReview, hasChanges } from "../content/draft";
import { Loading, Show, createMemo, createSignal, type Accessor } from "solid-js";
import { ScheduleDialog } from "../content/ScheduleDialog";
import { EntryStatus, saveLabel } from "../content/Status";
import { DiffView } from "../diff/lazy";
import type { FieldContext } from "../fields/FieldInput";
import { followedBlock } from "../fields/followed";
import { useEnv } from "../shell/env";
import { PropsPanel } from "./PropsPanel";
import type { Session } from "./session";

/**
 * A component region, selected from the page (REGION-3): its label, where it stands, its own Publish, and its fields.
 * It is one block, so there is nothing to compose, style per page or offer as a parameter here.
 */
export function RegionInspector(props: {
  session: Session;
  region: RegionDef;
  onPublish: () => void;
  /** Rich text of the region being edited in place on the canvas: its toolbar is the one in its field. */
  canvasRich: Accessor<{ block: string | null; prop: string; editor: RichEditor } | null>;
}) {
  const env = useEnv();
  const state = () => props.session.state;
  const [scheduling, setScheduling] = createSignal(false);
  const [diffing, setDiffing] = createSignal(false);
  const block = (): Block | undefined => state().doc?.blocks[0];
  const def = () => env.config.components.get(props.region.component ?? "");
  const issues = createMemo(() => {
    const one = block();
    return one ? validateBlocks(env.config, [followedBlock(env.config, one as Block)]).map((issue) => ({ ...issue, path: issue.path.replace(`blocks/${one.id}/`, "") })) : [];
  });
  const context: FieldContext = {
    config: env.config,
    api: env.api,
    get issues() {
      return issues();
    },
    rich(path) {
      const editing = props.canvasRich();
      return editing && editing.block === block()?.id && editing.prop === path ? editing.editor : undefined;
    },
  };
  return (
    <section class="cms-region-inspector" aria-label={`${props.region.label}, on every page`}>
      <header class="cms-region-head">
        <h2 class="cms-inspector-title">{props.region.label} · every page</h2>
        <div class="cms-region-status">
          <EntryStatus published={state().published} draft={state().draft} scheduled={state().schedules[0]} onSchedule={() => setScheduling(true)} onChanges={() => void props.session.save().then(() => setDiffing(true))} />
          <span class="cms-muted" role="status">
            {saveLabel(state().save, state().conflict)}
          </span>
        </div>
        <p class="cms-muted">Changes here appear on every page. They're published separately from the page, with the button below.</p>
        <div class="cms-region-actions">
          <Show when={canReview(state())}>
            <Button variant="secondary" icon={FileDiff} onClick={() => void props.session.save().then(() => setDiffing(true))}>
              Review changes
            </Button>
          </Show>
          <Button variant="primary" disabled={state().status !== "ready" || !hasChanges(state())} onClick={() => props.onPublish()}>
            Publish {props.region.label.charAt(0).toLowerCase() + props.region.label.slice(1)}
          </Button>
        </div>
      </header>
      <Show when={diffing()}>
        <Loading>
          <DiffView id={props.region.fragment} onClose={() => setDiffing(false)} />
        </Loading>
      </Show>
      <ScheduleDialog open={scheduling()} entry={props.region.fragment} title={props.region.label} onClose={() => setScheduling(false)} onChanged={() => void props.session.refreshSchedules()} />
      <Show when={state().status === "ready" && block() && def()} fallback={<div class="cms-pad"><Skeleton lines={4} /></div>}>
        <div class="cms-inspector-fields">
          <PropsPanel context={context} fields={def()!.props} values={block()!.props} onChange={(path, value) => props.session.dispatch({ type: "setProp", block: block()!.id, path, value })} />
        </div>
      </Show>
    </section>
  );
}
