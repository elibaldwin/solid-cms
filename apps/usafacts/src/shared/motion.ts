declare global {
  interface Window {
    /** Forces the closing polyfill on or off, for the tests. */
    ufMotionPolyfill?: boolean;
  }
}

/** The dialogs whose close is held while they take their closed pose. */
export const MOTION_SURFACES = ".uf-dialog";

const seconds = (list: string) => list.split(",").map((each) => Number.parseFloat(each) * (each.trim().endsWith("ms") ? 0.001 : 1) || 0);

/** How long a dialog's closing transition runs, from its computed style. */
function holdFor(dialog: HTMLDialogElement): number {
  const style = getComputedStyle(dialog);
  const times = seconds(style.transitionDuration);
  const delays = seconds(style.transitionDelay);
  return Math.max(0, ...times.map((time, at) => time + (delays[at % delays.length] ?? 0))) * 1000;
}

function hold(event: Event, dialog: Element | null, value?: string): void {
  if (!(dialog instanceof HTMLDialogElement) || !dialog.open || !dialog.matches(MOTION_SURFACES)) return;
  event.preventDefault();
  if (dialog.hasAttribute("data-closing")) return;
  const wait = holdFor(dialog);
  if (!wait) return dialog.close(value);
  dialog.setAttribute("data-closing", "");
  setTimeout(() => {
    dialog.removeAttribute("data-closing");
    dialog.close(value);
  }, wait);
}

/**
 * ANIM-3: where the browser can't keep a closing dialog drawn (no `overlay` transition: Safari and Firefox today), a
 * dialog's close (its close command, Escape or a press outside, a form with method "dialog") is held while the surface
 * takes its closed pose (data-closing, motion.css), then done. It does nothing where `overlay` is supported, holds no
 * values of its own (the time is the surface's computed transition), and without script the close is at once. A
 * popover's hiding can't be held, so a popover closes at once there. It starts with the client script.
 */
export function startMotion(): void {
  const forced = window.ufMotionPolyfill;
  if (forced === false || (forced !== true && CSS.supports("overlay", "auto"))) return;
  document.addEventListener("cancel", (event) => hold(event, event.target as Element | null), true);
  document.addEventListener("command", (event) => {
    if ((event as Event & { command?: string }).command === "close") hold(event, event.target as Element | null);
  }, true);
  document.addEventListener("submit", (event) => {
    const form = event.target as HTMLFormElement;
    if (form.method === "dialog") hold(event, form.closest("dialog"), (event.submitter as HTMLButtonElement | null)?.value);
  }, true);
}
