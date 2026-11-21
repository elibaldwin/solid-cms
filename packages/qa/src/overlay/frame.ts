import { describe } from "./context";
import { logs, onLog } from "./logs";
import { isMessage, type Message } from "./messages";
import { startPicking } from "./pick";

/** In a frame, such as the editor's preview, the script shows nothing: it reports errors and picks to the top window. */
export function runInFrame() {
  const post = (message: Message) => window.top?.postMessage(message, location.origin);
  for (const entry of logs) post({ qa: "log", entry });
  onLog((entry) => post({ qa: "log", entry }));
  let stop: (() => void) | undefined;
  const finish = () => {
    stop?.();
    stop = undefined;
  };
  addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.source !== window.top || !isMessage(event.data)) return;
    if (event.data.qa === "pick-stop") finish();
    if (event.data.qa !== "pick-start" || stop) return;
    stop = startPicking({
      onHover: (element) => {
        const rect = element?.getBoundingClientRect();
        post({ qa: "hover", box: rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null });
      },
      onPick: (element) => {
        finish();
        post({ qa: "pick", picked: describe(element) });
      },
      onCancel: () => {
        finish();
        post({ qa: "pick-cancel" });
      },
    });
  });
}
