import type { JSX } from "@solidjs/web";
import { For, Show, children, createContext, createStore, useContext } from "solid-js";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide";
import { Button, IconButton } from "./Button";
import { Icon, type IconNode } from "./Icon";

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger";

/** A short status label. */
export function Badge(props: { tone?: Tone; icon?: IconNode; class?: string; children: JSX.Element }) {
  return (
    <span class={["cms-badge", props.class]} data-tone={props.tone ?? "neutral"}>
      <Show when={props.icon}>{(icon) => <Icon icon={icon()} size="sm" />}</Show>
      {props.children}
    </span>
  );
}

/** A key or key combination. */
export function Kbd(props: { children: JSX.Element }) {
  return <kbd class="cms-kbd">{props.children}</kbd>;
}

export function Spinner(props: { label?: string; size?: "sm" | "md" }) {
  return <span class="cms-spinner" data-size={props.size} role="status" aria-label={props.label ?? "Loading"} />;
}

/** A placeholder with the shape of what is loading. Sizes are given in lines or as the content's own class. */
export function Skeleton(props: { lines?: number; shape?: "text" | "block" | "circle"; class?: string }) {
  return (
    <span class={["cms-skeleton-group", props.class]} aria-hidden="true">
      <For each={Array.from({ length: props.lines ?? 1 })}>{() => <span class="cms-skeleton" data-shape={props.shape ?? "text"} />}</For>
    </span>
  );
}

/** What a list, panel or search shows when it has nothing: what this is, why it is empty, and what to do next. */
export function EmptyState(props: { icon?: IconNode; title: string; description?: string; size?: "sm" | "md"; children?: JSX.Element }) {
  const actions = children(() => props.children);
  return (
    <div class="cms-empty" data-size={props.size ?? "md"}>
      <Show when={props.icon}>
        {(icon) => (
          <span class="cms-empty-icon" aria-hidden="true">
            <Icon icon={icon()} size="lg" />
          </span>
        )}
      </Show>
      <p class="cms-h3">{props.title}</p>
      <Show when={props.description}>
        <p class="cms-muted">{props.description}</p>
      </Show>
      <Show when={actions()}>
        <div class="cms-empty-actions">{actions()}</div>
      </Show>
    </div>
  );
}

/** A message in the flow of the page: a validation summary, a warning about state. */
export function Callout(props: { tone?: Exclude<Tone, "neutral">; title?: string; role?: "alert" | "status" | "note"; class?: string; children?: JSX.Element }) {
  const icons: Record<Exclude<Tone, "neutral">, IconNode> = { accent: Info, success: CircleCheck, warning: TriangleAlert, danger: CircleAlert };
  return (
    <div class={["cms-callout", props.class]} data-tone={props.tone ?? "accent"} role={props.role ?? "note"}>
      <Icon icon={icons[props.tone ?? "accent"]} />
      <div class="cms-callout-body">
        <Show when={props.title}>
          <p class="cms-h3">{props.title}</p>
        </Show>
        {props.children}
      </div>
    </div>
  );
}

export interface ToastInput {
  title: string;
  description?: string;
  tone?: Exclude<Tone, "neutral" | "accent"> | "neutral";
  /** One follow-up, e.g. Undo. `name`, when the label alone would be one more button of that name on screen: "Undo the deletion". */
  action?: { label: string; onSelect: () => void; name?: string };
  /** Milliseconds before it leaves by itself. 0 keeps it until dismissed. Defaults to 5000, or 0 for errors. */
  duration?: number;
}
interface ToastItem extends ToastInput {
  id: number;
}

const ToastContext = createContext<{ show: (toast: ToastInput) => void }>();

/** Shows a toast from anywhere under a ToastProvider. */
export const useToast = () => useContext(ToastContext);

/** Holds the toasts and draws them in the corner, above everything, dialogs included. */
export function ToastProvider(props: { children: JSX.Element }) {
  const [toasts, setToasts] = createStore<ToastItem[]>([]);
  let region: HTMLDivElement | undefined;
  let next = 1;
  const timers = new Map<number, ReturnType<typeof setTimeout>>();
  const dismiss = (id: number) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    // Counted before the write: the store still reads as it was until the next flush.
    const remaining = toasts.filter((toast) => toast.id !== id).length;
    setToasts((list) => list.filter((toast) => toast.id !== id));
    if (remaining === 0 && region?.matches(":popover-open")) region.hidePopover();
  };
  const arm = (toast: ToastItem) => {
    const duration = toast.duration ?? (toast.tone === "danger" ? 0 : 5000);
    if (duration > 0) timers.set(toast.id, setTimeout(() => dismiss(toast.id), duration));
  };
  const show = (input: ToastInput) => {
    const toast = { ...input, id: next++ };
    setToasts((list) => {
      list.push(toast);
    });
    // Re-entering the top layer puts the toasts above a dialog that opened since.
    if (region?.matches(":popover-open")) region.hidePopover();
    region?.showPopover();
    arm(toast);
  };
  const icons: Record<NonNullable<ToastInput["tone"]>, IconNode> = { neutral: Info, success: CircleCheck, warning: TriangleAlert, danger: CircleAlert };
  return (
    <ToastContext value={{ show }}>
      {props.children}
      {/* The region announces what is added to it; a toast is a status in it, or an alert when something failed. */}
      <div ref={region} class="cms-toaster cms-ui" popover="manual" role="region" aria-label="Notifications" aria-live="polite">
        <For each={toasts}>
          {(toast) => (
            <div
              class="cms-toast"
              data-tone={toast.tone ?? "neutral"}
              role={toast.tone === "danger" ? "alert" : undefined}
              onPointerEnter={() => clearTimeout(timers.get(toast.id))}
              onPointerLeave={() => arm(toast)}
            >
              <Icon icon={icons[toast.tone ?? "neutral"]} class="cms-toast-icon" />
              <div class="cms-toast-body">
                <p class="cms-toast-title">{toast.title}</p>
                <Show when={toast.description}>
                  <p class="cms-muted">{toast.description}</p>
                </Show>
              </div>
              <Show when={toast.action}>
                {(action) => (
                  <Button
                    size="sm"
                    aria-label={action().name}
                    onClick={() => {
                      action().onSelect();
                      dismiss(toast.id);
                    }}
                  >
                    {action().label}
                  </Button>
                )}
              </Show>
              <IconButton icon={X} label="Dismiss" size="sm" onClick={() => dismiss(toast.id)} />
            </div>
          )}
        </For>
      </div>
    </ToastContext>
  );
}
