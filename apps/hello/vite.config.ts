import { cmsHost } from "@cms/host/vite";
import { defineConfig } from "vite";

// Server rendering, the editor and its preview, sign-in and uploaded files, by convention: see cmsHost().
export default defineConfig({ plugins: [cmsHost()] });
