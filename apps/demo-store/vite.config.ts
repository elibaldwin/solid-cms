import { cmsHost } from "@cms/host/vite";
import { defineConfig } from "vite";

// The store's own middleware, server entry, site and islands, by the host's conventions (see cmsHost()).
export default defineConfig({ plugins: [cmsHost()] });
