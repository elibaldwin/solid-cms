import { mountEditor } from "@cms/editor";
import config from "../../cms.config";
import * as api from "../server/editor";

mountEditor(document.getElementById("cms-root")!, { config, api, basePath: "/admin", previewUrl: "/admin/preview" });
