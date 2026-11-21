// The logs module goes first: its hooks are installed before any other code on the page runs.
import { firstRun } from "./logs";
import { runInFrame } from "./frame";
import { mountOverlay } from "./ui";

const script = document.currentScript instanceof HTMLScriptElement ? document.currentScript : null;
const config = { app: script?.dataset.qaApp ?? "app", round: Number(script?.dataset.qaRound ?? 1), nonce: script?.dataset.qaNonce ?? "" };

if (firstRun) {
  if (window !== window.top) runInFrame();
  else mountOverlay(config);
}
