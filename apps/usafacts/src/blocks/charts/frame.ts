/** How long an embed's page has to say its height before it is given up on. */
const DRAW_MS = 15_000;

/**
 * Starts an embed's frame with the page, as live's are (SLIDE-2), once its box is drawn (SLIDE-3), and follows the heights its own page sends. Until then
 * the box keeps the height the content declares. A frame that hasn't loaded in time, or with `answers` one that hasn't said its
 * height, is given up on (data-state "failed", CLOAD-3): Datawrapper's charts always say it, Flourish's only when their
 * height changes. Called again after a failure, it starts afresh.
 */
export function startFrame(root: HTMLElement, frame: HTMLIFrameElement, address: string, heightOf: (data: unknown) => number | undefined, answers: boolean): () => void {
  let failed: ReturnType<typeof setTimeout> | undefined;
  root.dataset.state = "waiting";
  const onMessage = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow) return;
    let data: unknown = event.data;
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch {
        return;
      }
    }
    const height = heightOf(data);
    if (height === undefined || !Number.isFinite(height) || height <= 0) return;
    clearTimeout(failed);
    root.dataset.state = "drawn";
    root.style.setProperty("--uf-embed-height", `${Math.ceil(height)}px`);
  };
  const onLoad = () => {
    if (answers || root.dataset.state !== "loading") return;
    clearTimeout(failed);
    root.dataset.state = "drawn";
  };
  frame.addEventListener("load", onLoad);
  addEventListener("message", onMessage);
  const unwatch = whenShown(root, () => {
    root.dataset.state = "loading";
    failed = setTimeout(() => {
      root.dataset.state = "failed";
    }, DRAW_MS);
    frame.src = address;
  });
  return () => {
    unwatch();
    clearTimeout(failed);
    frame.removeEventListener("load", onLoad);
    removeEventListener("message", onMessage);
  };
}

/**
 * Runs `start` once the element is drawn: at once when it is, else when what hides it (a closed dialog or sheet, a
 * closed fold, anything display: none) first shows it, so a chart starts at its own size (SLIDE-3).
 */
export function whenShown(element: HTMLElement, start: () => void): () => void {
  const shown = () => element.getClientRects().length > 0;
  if (shown()) {
    start();
    return () => {};
  }
  const watch = new ResizeObserver(() => {
    if (!shown()) return;
    watch.disconnect();
    start();
  });
  watch.observe(element);
  return () => watch.disconnect();
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Datawrapper's frame says { "datawrapper-height": { <chart id>: height } }. */
export const datawrapperHeight = (data: unknown): number | undefined => {
  const heights = isObject(data) ? data["datawrapper-height"] : undefined;
  const first = isObject(heights) ? Object.values(heights)[0] : undefined;
  return typeof first === "number" ? first : undefined;
};

/** Flourish's public embed, with ?auto=1, says { sender: "Flourish", method: "resize", height }. */
export const flourishHeight = (data: unknown): number | undefined =>
  isObject(data) && data.sender === "Flourish" && data.method === "resize" && typeof data.height === "number" ? data.height : undefined;
