import { PREVIEW_BRIDGE, PREVIEW_READY, mountPreview } from "@cms/solid";
import config from "../../cms.config";
import PageView from "../PageView";

const bridge = mountPreview({ config, root: document.getElementById("cms-root")!, PageView });
(window as unknown as Record<string, unknown>)[PREVIEW_BRIDGE] = bridge;
window.parent.postMessage(PREVIEW_READY, location.origin);
