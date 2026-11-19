"use server";

import { isValidationError } from "@cms/core";
import type { EntrySummary, LoadedPage, PageSummary, SaveResult } from "@cms/editor";
import config from "../../cms.config";
import { cms } from "./cms";

// These back the editor. They have no access control yet (EXT-4).

export async function listPages(): Promise<PageSummary[]> {
  const store = await cms;
  const lists = await Promise.all([...config.pages.keys()].map((type) => store.list(type)));
  return lists
    .flat()
    .map((entry) => ({
      id: entry.id,
      type: entry.type,
      title: String(entry.data.title ?? ""),
      path: String(entry.data.path ?? ""),
      published: entry.published,
      draft: entry.stage === "draft",
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

export async function loadPage(id: string): Promise<LoadedPage | null> {
  const store = await cms;
  const entry = await store.get(id, "draft");
  if (!entry || !config.pages.has(entry.type)) return null;
  return { id: entry.id, type: entry.type, published: entry.published, data: entry.data, resolved: await store.resolveRefs(entry.type, entry.data) };
}

export async function saveDraft(id: string, data: Record<string, unknown>): Promise<SaveResult> {
  try {
    await (await cms).save(id, data);
    return { ok: true };
  } catch (error) {
    if (isValidationError(error)) return { ok: false, issues: error.issues };
    throw error;
  }
}

export async function searchEntries(types: string[], query: string): Promise<EntrySummary[]> {
  const store = await cms;
  const known = types.filter((type) => config.types.has(type));
  return (await Promise.all(known.map((type) => store.search(type, query)))).flat();
}

export async function resolveRefs(type: string, data: Record<string, unknown>) {
  return (await cms).resolveRefs(type, data);
}
