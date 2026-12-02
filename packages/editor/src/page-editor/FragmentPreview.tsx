import { FRAGMENT, type Block, type PreviewScene } from "@cms/core";
import type { PreviewBridge } from "@cms/solid";
import { Icon, NumberInput, Select, tooltip, useToast } from "@cms/ui";
import { SquareDashed } from "@cms/ui/icons";
import { Show, createEffect, createSignal, untrack, type Accessor } from "solid-js";
import { useEnv } from "../shell/env";
import type { Session } from "./session";

/** A scene's blocks with the fragment where the scene leaves room for it, and the id of the instance that holds it. */
function placeIn(scene: PreviewScene, fragment: string): { blocks: Block[]; instance: string } {
  let instance = "";
  const place = (blocks: readonly Block[]): Block[] =>
    blocks.map((block) => {
      if (block.type === FRAGMENT && !block.props.fragment) {
        instance = block.id;
        return { ...block, props: { fragment } };
      }
      return block.slots ? { ...block, slots: Object.fromEntries(Object.entries(block.slots).map(([name, children]) => [name, place(children)])) } : block;
    });
  const blocks = place(scene.blocks);
  return { blocks, instance };
}

/**
 * How the fragment being edited is shown (PROTO-1, PROTO-2): on its own, in a box as wide as the block it would be
 * placed in, or in one of the site's made-up pages, edited there as it is in place on a page.
 */
export function FragmentPreview(props: { session: Session; fragment: string; bridge: Accessor<PreviewBridge | undefined> }) {
  const env = useEnv();
  const toast = useToast();
  const scenes = () => env.config.editor.scenes ?? [];
  const [scene, setScene] = createSignal("");
  const [parent, setParent] = createSignal<number | undefined>();
  // A new preview starts with the fragment on its own; its box's handle reports the width it was dragged to.
  createEffect(
    () => props.bridge(),
    (ready) => {
      setScene("");
      setParent(undefined);
      return ready?.on((event) => {
        if (event.type === "parent") setParent(event.width);
      });
    },
  );
  const fragmentDoc = () => untrack(() => ({ doc: props.session.state.doc, resolved: props.session.state.resolved, fragments: props.session.state.fragments, selected: props.session.state.selected }));
  const show = async (name: string) => {
    const ready = props.bridge();
    const now = fragmentDoc();
    if (!ready || !now.doc) return;
    const chosen = scenes().find((each) => each.name === name);
    if (!chosen) {
      ready.setScope(null);
      await ready.load(now.doc, now.resolved, now.fragments);
      ready.setParent(parent() ?? null);
    } else {
      const fragment = untrack(() => props.fragment);
      const { blocks, instance } = placeIn(chosen, fragment);
      const fields = { ...chosen.fields };
      let around: Awaited<ReturnType<typeof env.api.resolveContent>>;
      try {
        around = await env.api.resolveContent(chosen.type, { ...fields, blocks });
      } catch {
        toast?.show({ title: `Couldn't show the fragment in “${chosen.label}”`, description: "Try again, or show it on its own.", tone: "danger" });
        return;
      }
      ready.setScope(null);
      await ready.load({ type: chosen.type, fields, blocks }, around.resolved, around.fragments);
      ready.setScope({ instance, fragment });
      await ready.load(now.doc, now.resolved, now.fragments);
    }
    setScene(name);
    ready.select(now.selected);
  };
  return (
    <div class="cms-fragment-view" role="group" aria-label="Fragment preview">
      <Show when={scenes().length > 0}>
        <Select
          size="sm"
          aria-label="Show the fragment"
          value={scene()}
          options={[{ value: "", label: "On its own" }, ...scenes().map((each) => ({ value: each.name, label: each.label }))]}
          onChange={(event) => void show(event.currentTarget.value)}
        />
      </Show>
      <Show when={scene() === ""}>
        <span ref={tooltip(() => "The width of the block it's placed in. Leave empty for the page's width.")}>
          <NumberInput
            size="sm"
            label="Parent width"
            leading={<Icon icon={SquareDashed} size="sm" />}
            placeholder="page"
            value={parent()}
            min={120}
            max={3840}
            onChange={(width) => {
              setParent(width);
              props.bridge()?.setParent(width ?? null);
            }}
          />
        </span>
      </Show>
    </div>
  );
}
