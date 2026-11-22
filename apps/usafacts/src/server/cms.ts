import { remoteJsonSource } from "@cms/host/remote";
import { createSite } from "@cms/host/site";
import config from "../../cms.config";
import openDb from "../../cms.db";
import migrations from "../../migrations";
import { chartDataHosts } from "../hosts";

// The site as the host would make it, with one source of outside data: a remote chart's JSON, read on the server when
// a page renders and kept in .data/flourish (CHART-8, DECISIONS 0139).
export const site = createSite({
  config,
  migrations,
  openDb,
  mediaDir: ".data/media",
  sources: { flourish: remoteJsonSource({ dir: ".data/flourish", hosts: chartDataHosts }) },
});
