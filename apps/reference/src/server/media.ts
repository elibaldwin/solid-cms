import { createAssetLibrary, fileStorage, sharpTransformer, type AssetLibrary } from "@cms/core/assets";
import type { Cms } from "@cms/core/server";
import { url, usesPglite } from "../../cms.db";

/**
 * Where uploaded files are kept on this machine: a folder per database, so two databases never share files and
 * seeding one can't touch another's. CMS_MEDIA_DIR names it outright. Files are served from /media.
 */
export const mediaDir = process.env.CMS_MEDIA_DIR ?? `.data/media/${usesPglite ? "pglite" : new URL(url).pathname.slice(1)}`;

export const createLibrary = (cms: Cms, dir = mediaDir): AssetLibrary => createAssetLibrary({ cms, storage: fileStorage({ dir, baseUrl: "/media" }), transformer: sharpTransformer() });
