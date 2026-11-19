"use server";

import { isValidationError, type Issue } from "@cms/core";
import { createPreviewToken, type PublishBlockedError, type ReferencedError } from "@cms/core/server";
import type { EntrySummary, LoadedPage, PageSummary, PublishResult, SaveResult } from "@cms/editor";
import config from "../../cms.config";
import { cms } from "./cms";
import { previewSecret } from "./preview";

// These back the editor. They have no access control yet (EXT-4).

/** Turns the errors a write can be refused with into issues the editor shows. Anything else is a real failure. */
function refusal(error: unknown): { ok: false; issues: Issue[] } {
  // Errors are told apart by name, not by class: a dev server can hold two copies of the module that defines them.
  if (isValidationError(error)) return { ok: false, issues: error.issues };
  if (error instanceof Error && error.name === "PublishBlockedError") {
    const blocked = error as PublishBlockedError;
    return { ok: false, issues: blocked.unpublished.map((ref) => ({ path: ref.path, message: `points at "${ref.target}", which is not published` })) };
  }
  if (error instanceof Error && error.name === "ReferencedError") {
    const referenced = error as ReferencedError;
    return { ok: false, issues: referenced.usages.map((usage) => ({ path: usage.path, message: `is used by ${usage.type} "${usage.id}"` })) };
  }
  throw error;
}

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
  return {
    id: entry.id,
    type: entry.type,
    published: entry.published,
    draft: entry.stage === "draft",
    data: entry.data,
    resolved: await store.resolveRefs(entry.type, entry.data),
  };
}

export async function saveDraft(id: string, data: Record<string, unknown>): Promise<SaveResult> {
  try {
    await (await cms).save(id, data);
    return { ok: true };
  } catch (error) {
    return refusal(error);
  }
}

export async function publishPage(id: string, data: Record<string, unknown>): Promise<PublishResult> {
  try {
    const store = await cms;
    await store.save(id, data);
    await store.publish(id);
    return { ok: true };
  } catch (error) {
    return refusal(error);
  }
}

export async function unpublishPage(id: string): Promise<SaveResult> {
  try {
    await (await cms).unpublish(id);
    return { ok: true };
  } catch (error) {
    return refusal(error);
  }
}

export async function discardDraft(id: string): Promise<void> {
  await (await cms).discard(id);
}

export async function previewLink(id: string): Promise<string> {
  const entry = await (await cms).get(id, "draft");
  const path = String(entry?.data.path ?? "/");
  return `${path}?preview=${createPreviewToken(previewSecret, path)}`;
}

export async function searchEntries(types: string[], query: string): Promise<EntrySummary[]> {
  const store = await cms;
  const known = types.filter((type) => config.types.has(type));
  return (await Promise.all(known.map((type) => store.search(type, query)))).flat();
}

export async function resolveRefs(type: string, data: Record<string, unknown>) {
  return (await cms).resolveRefs(type, data);
}
