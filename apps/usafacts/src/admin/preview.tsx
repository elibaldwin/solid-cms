import { PREVIEW_BRIDGE, PREVIEW_READY, mountPreview } from "@cms/solid";
import config from "../../cms.config";
import PageView from "../PageView";

// The page as it is being edited, drawn by the same components as the published site.
const bridge = mountPreview({ config, root: document.getElementById("cms-root")!, PageView });
(window as unknown as Record<string, unknown>)[PREVIEW_BRIDGE] = bridge;
window.parent.postMessage(PREVIEW_READY, location.origin);
