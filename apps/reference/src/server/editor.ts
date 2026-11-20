"use server";

// The editor's server functions: each a wrapper over the host kit's, so this module is all the bundler needs to
// see to make them callable from the browser.
import type { AssetQuery, EntryQuery } from "@cms/editor";
import { createEditorApi } from "@cms/host/editor-api";
import config from "../../cms.config";
import { currentUser } from "./auth";
import { site } from "./cms";
import { previewSecret } from "./preview";

const api = createEditorApi({ config, site, currentUser, previewSecret });

export async function loadSession() {
  return api.loadSession();
}

export async function savePreference(key: string, value: string | number | boolean | object) {
  return api.savePreference(key, value);
}

export async function listPages() {
  return api.listPages();
}

export async function loadPage(id: string) {
  return api.loadPage(id);
}

export async function listFragments() {
  return api.listFragments();
}

export async function fragmentPages(id: string) {
  return api.fragmentPages(id);
}

export async function saveDraft(id: string, data: Record<string, unknown>, revision?: string) {
  return api.saveDraft(id, data, revision);
}

export async function listEntries(type: string, query: EntryQuery) {
  return api.listEntries(type, query);
}

export async function loadEntry(id: string) {
  return api.loadEntry(id);
}

export async function createEntry(type: string, data: Record<string, unknown>) {
  return api.createEntry(type, data);
}

export async function deleteEntry(id: string) {
  return api.deleteEntry(id);
}

export async function loadVersion(id: string, version: number) {
  return api.loadVersion(id, version);
}

export async function restoreVersion(id: string, version: number) {
  return api.restoreVersion(id, version);
}

export async function publishEntry(id: string, data: Record<string, unknown>, revision?: string) {
  return api.publishEntry(id, data, revision);
}

export async function unpublishEntry(id: string) {
  return api.unpublishEntry(id);
}

export async function discardDraft(id: string) {
  return api.discardDraft(id);
}

export async function previewLink(id: string) {
  return api.previewLink(id);
}

export async function searchEntries(types: string[], query: string) {
  return api.searchEntries(types, query);
}

export async function resolveContent(type: string, data: Record<string, unknown>, id?: string) {
  return id ? api.resolveContent(type, data, id) : api.resolveContent(type, data);
}

export async function listAssets(query: AssetQuery) {
  return api.listAssets(query);
}

export async function assetFolders() {
  return api.assetFolders();
}

export async function loadAsset(id: string) {
  return api.loadAsset(id);
}

export async function updateAsset(id: string, values: Record<string, unknown>) {
  return api.updateAsset(id, values);
}

export async function deleteAsset(id: string) {
  return api.deleteAsset(id);
}

export async function createPage(type: string, data: Record<string, unknown>, template?: string) {
  return api.createPage(type, data, template);
}

export async function duplicateEntry(id: string) {
  return api.duplicateEntry(id);
}

export async function scheduleChange(id: string, action: "publish" | "unpublish", at: string) {
  return api.scheduleChange(id, action, at);
}

export async function unscheduleChange(scheduleId: string) {
  return api.unscheduleChange(scheduleId);
}

export async function listScheduled(entry?: string) {
  return api.listScheduled(entry);
}

export async function publishEntries(ids: string[]) {
  return api.publishEntries(ids);
}

export async function unpublishEntries(ids: string[]) {
  return api.unpublishEntries(ids);
}
