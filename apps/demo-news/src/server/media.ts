import type { AssetLibrary } from "@cms/core/assets";
import type { Cms } from "@cms/core/server";
import { mediaLibrary } from "@cms/host/site";
import { url, usesPglite } from "../../cms.db";

/** Uploaded photos, in a folder per database. CMS_MEDIA_DIR names it outright. Served from /media. */
export const mediaDir = process.env.CMS_MEDIA_DIR ?? `.data/media/${usesPglite ? "pglite" : new URL(url).pathname.slice(1)}`;

export const createLibrary = (cms: Cms, dir = mediaDir): AssetLibrary => mediaLibrary(cms, dir);
