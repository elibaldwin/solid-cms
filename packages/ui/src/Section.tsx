import type { JSX } from "@solidjs/web";
import { Show, createSignal, createUniqueId } from "solid-js";
import { ChevronRight } from "lucide";
import { Icon } from "./Icon";

/** A titled group that folds away. Its content stays mounted while closed, so inputs keep their state. */
export function Section(props: {
  title: string;
  /** Set to control it from outside; otherwise it keeps its own state. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** A dot in the header: something inside is set. Its meaning is given by indicatorLabel. */
  indicator?: boolean;
  indicatorLabel?: string;
  /** Controls at the end of the header, e.g. a reset button. */
  actions?: JSX.Element;
  class?: string;
  children: JSX.Element;
}) {
  const id = createUniqueId();
  const [own, setOwn] = createSignal(() => props.defaultOpen ?? true);
  const open = () => props.open ?? own();
  const toggle = () => {
    const next = !open();
    setOwn(next);
    props.onOpenChange?.(next);
  };
  return (
    <section class={["cms-section", props.class]} data-open={open() ? "" : undefined}>
      <div class="cms-section-header">
        <h3 class="cms-section-heading">
          <button type="button" class="cms-section-trigger" id={`${id}-trigger`} aria-expanded={open() ? "true" : "false"} aria-controls={`${id}-content`} onClick={toggle}>
            <Icon icon={ChevronRight} size="sm" class="cms-section-chevron" />
            <span>{props.title}</span>
            <Show when={props.indicator}>
              <span class="cms-section-dot" role="img" aria-label={props.indicatorLabel ?? "Has values"} />
            </Show>
          </button>
        </h3>
        {props.actions}
      </div>
      <div class="cms-section-content" id={`${id}-content`} role="region" aria-labelledby={`${id}-trigger`} hidden={!open()}>
        {props.children}
      </div>
    </section>
  );
}
