import type { Issue, ResolvedRefs } from "@cms/core";

/** An entry as pickers and lists show it. */
export interface EntrySummary {
  id: string;
  type: string;
  label: string;
  detail?: string;
  image?: string;
  published: boolean;
}

export interface PageSummary {
  id: string;
  type: string;
  title: string;
  path: string;
  published: boolean;
  /** True when there are saved changes that aren't published. */
  draft: boolean;
}

export interface LoadedPage {
  id: string;
  type: string;
  published: boolean;
  /** Stored field values, references as ids. */
  data: Record<string, unknown>;
  resolved: ResolvedRefs;
}

export type SaveResult = { ok: true } | { ok: false; issues: Issue[] };

/** The server calls the editor makes. The host implements them as server functions over its Cms instance. */
export interface EditorApi {
  listPages(): Promise<PageSummary[]>;
  loadPage(id: string): Promise<LoadedPage | null>;
  saveDraft(id: string, data: Record<string, unknown>): Promise<SaveResult>;
  resolveRefs(type: string, data: Record<string, unknown>): Promise<ResolvedRefs>;
  /** Entries of one or more types whose label matches the query, for the reference picker. */
  searchEntries(types: string[], query: string): Promise<EntrySummary[]>;
}
