import { mountEditor } from "@cms/editor";
import config from "../../cms.config";

// The editor calls the host's editor routes under /admin (see middleware.ts).
mountEditor(document.getElementById("cms-root")!, { config, basePath: "/admin", previewUrl: "/admin/preview" });
