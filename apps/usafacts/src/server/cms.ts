import { remoteJsonSource } from "@cms/host/remote";
import { createSite } from "@cms/host/site";
import config from "../../cms.config";
import openDb from "../../cms.db";
import migrations from "../../migrations";
import { chartDataHosts } from "../hosts";

// The site as the host would make it, with one source of outside data: a remote chart's JSON, read on the server when
// a page renders and kept in .data/flourish (CHART-8, DECISIONS 0139). The page gets the kept copy's address on this
// origin, and the chart fetches it when it starts, so the data isn't written into the page (DECISIONS 0144).
export const CHART_DATA = { dir: ".data/flourish", servedAt: "/chart-data" } as const;
export const site = createSite({
  config,
  migrations,
  openDb,
  mediaDir: ".data/media",
  sources: { flourish: remoteJsonSource({ ...CHART_DATA, hosts: chartDataHosts }) },
});
