import { cmsHost } from "@cms/host/vite";
import { defineConfig } from "vite";

// The generated site needs nothing beyond the host's conventions: its config, its page view and its placeholders.
export default defineConfig({ plugins: [cmsHost()] });
