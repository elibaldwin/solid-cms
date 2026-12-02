import { blockStylesCss, formatCss, type Block, type CmsConfig } from "@cms/core";
import { Button, Dialog, EmptyState, SegmentedControl, useToast } from "@cms/ui";
import { Braces } from "@cms/ui/icons";
import { Show, createSignal } from "solid-js";

/** The selected block's styles at every breakpoint and in every state, as CSS to read and copy; nothing is edited here (CSS-1). */
export function AllStyles(props: { config: CmsConfig; block: Block; label: string; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [emitted, setEmitted] = createSignal(false);
  const text = () => {
    const css = blockStylesCss(props.config, props.block, { emitted: emitted() });
    if (!css.variant && !css.own) return "";
    const parts = css.variant ? [`/* The “${css.variant.name}” variant, under this block's own */`, formatCss(css.variant.css), "", "/* This block */"] : [];
    return [...parts, css.own ? formatCss(css.own) : "/* Nothing set on this block. */"].join("\n");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text());
      toast.show({ title: "Copied the CSS" });
    } catch {
      toast.show({ title: "Couldn't copy the CSS", description: "Select the text and copy it instead.", tone: "warning" });
    }
  };
  return (
    <Dialog
      open={props.open}
      onClose={() => props.onClose()}
      title={`All styles for ${props.label}`}
      description="This block's styles at every breakpoint and in every state. To change them, use the Style tab."
      size="lg"
      footer={
        <Button variant="primary" disabled={!text()} onClick={() => void copy()}>
          Copy CSS
        </Button>
      }
    >
      <div class="cms-all-styles">
        <Show when={props.config.styleOutput}>
          <SegmentedControl
            size="sm"
            label="Show"
            value={emitted() ? "emitted" : "stored"}
            onChange={(value) => setEmitted(value === "emitted")}
            options={[
              { value: "stored", label: "As stored" },
              { value: "emitted", label: "As the site writes it" },
            ]}
          />
        </Show>
        <Show when={text()} fallback={<EmptyState size="sm" icon={Braces} title="No styles on this block yet" />}>
          <pre class="cms-all-styles-css cms-mono" tabindex={0} aria-label="CSS">
            {text()}
          </pre>
        </Show>
      </div>
    </Dialog>
  );
}
