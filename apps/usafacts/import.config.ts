import type { ImportConfig } from "@cms/import-builder";

// The load's own settings: the schema is kept by hand (src/schema), so only what the load reads is here.
export default {
  // LINK-3: the site's hosts, and Builder's preview hosts, whose links an editor left by mistake.
  site: { hosts: ["usafacts.org", "www.usafacts.org"], previewHosts: ["builder.usafacts.org", "builder.qa.usafacts.org"], redirects: "redirects.csv" },
  // REL-1: an answer's or explainer's update status, which its lists show ("Updates monthly"), lives in a block.
  fromBlocks: {
    "answer-page": { updateStatus: { component: "DataUpdateStatus", prop: "dataUpdateStatusKey" } },
    "explanser-page": { updateStatus: { component: "DataUpdateStatus", prop: "dataUpdateStatusKey" } },
  },
} satisfies ImportConfig;
