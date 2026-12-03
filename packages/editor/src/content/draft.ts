import type { Issue } from "@cms/core";
import type { DiscardedDraft, EditorApi, SaveResult } from "../api";

/**
 * Where an entry's unsaved changes stand. "saved" means nothing changed after the last save began; an edit made while a
 * save was on its way leaves it "dirty". A conflict (someone else saved since this copy was loaded) is a flag of its own.
 */
export type SaveStatus = "clean" | "dirty" | "saving" | "saved" | "failed";

/** What the draft lifecycle keeps in its owner's store, for the screen to show. */
export interface DraftFields {
  save: SaveStatus;
  /** Someone else saved since this copy was loaded, so it can't be saved over theirs until it is reloaded. */
  conflict: boolean;
  /** Why the last write was refused. */
  issues: Issue[];
  published: boolean;
  /** Saved changes that aren't published. */
  draft: boolean;
  /** When it was last published, if it is. */
  publishedAt: string | null;
}

/** Edits not yet saved, or a save under way or refused: they will be the draft once saved. */
const unsaved = (fields: Pick<DraftFields, "save">) => fields.save === "dirty" || fields.save === "saving" || fields.save === "failed";

/** CHANGED-2, CHANGED-3: there is something to publish. A published entry whose draft equals it has nothing. */
export const hasChanges = (fields: Pick<DraftFields, "save" | "published" | "draft">): boolean => !fields.published || fields.draft || unsaved(fields);

/** CHANGED-5: there are changes to review against the published version. */
export const canReview = (fields: Pick<DraftFields, "save" | "published" | "draft">): boolean => fields.published && (fields.draft || unsaved(fields));

export interface DraftOptions {
  api: () => Pick<EditorApi, "saveDraft" | "publishEntry" | "unpublishEntry" | "discardDraft">;
  id: () => string;
  /** The data as it is now, read through the store's draft so that no staged write is missed (SOLID-NOTES, M22). */
  read: () => Record<string, unknown>;
  /** Writes the fields into the owner's store. */
  update: (fields: Partial<DraftFields>) => void;
  /** Saves this many ms after the last edit. Without it, only on request. */
  autosave?: number;
}

const unreachable = (error: unknown): SaveResult => ({
  ok: false,
  issues: [{ path: "", message: `Couldn't reach the server, so this wasn't saved. Your changes are still here. Try again in a moment. (${error instanceof Error ? error.message : String(error)})` }],
});

/**
 * One entry's draft lifecycle (SAFE-4), shared by the page editor and the entry form: every write (save, publish,
 * unpublish, discard) goes through one queue, in order, each with the revision the one before it came back with.
 */
export function createDraft(options: DraftOptions) {
  let revision: string | undefined;
  /** Bumped by every edit: a write that began at another generation leaves the draft dirty. */
  let generation = 0;
  /** The generation last loaded or written: a save at it has nothing to write. */
  let written = 0;
  let status: SaveStatus = "clean";
  let conflict = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let writing: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const next = writing.then(work, work);
    writing = next.catch(() => undefined);
    return next;
  };
  const set = (fields: Partial<DraftFields>) => {
    if (fields.save) status = fields.save;
    if (fields.conflict !== undefined) conflict = fields.conflict;
    options.update(fields);
  };
  const schedule = () => {
    clearTimeout(timer);
    if (options.autosave !== undefined && !conflict) timer = setTimeout(() => void save(), options.autosave);
  };
  const call = async (work: () => Promise<SaveResult>): Promise<SaveResult> => {
    try {
      return await work();
    } catch (error) {
      return unreachable(error);
    }
  };

  /** Saves, or saves and publishes, what the entry holds when its turn comes. */
  function write(kind: "save" | "publish"): Promise<boolean> {
    clearTimeout(timer);
    return inTurn(async () => {
      const began = generation;
      // Saving with no edit since the last load or write would only move the entry's updated time.
      if (kind === "save" && began === written && !conflict) return true;
      const data = options.read();
      set({ save: "saving" });
      const api = options.api();
      const result = await call(() => (kind === "publish" ? api.publishEntry(options.id(), data, revision) : api.saveDraft(options.id(), data, revision)));
      // A refused publish may still have saved the draft first: its revision is the one to send next.
      revision = result.revision ?? revision;
      if (result.ok) written = began;
      const later = generation !== began;
      if (result.ok) set({ save: later ? "dirty" : kind === "publish" ? "clean" : "saved", issues: [], ...(kind === "publish" ? { published: true, draft: false, publishedAt: new Date().toISOString() } : { draft: result.draft ?? true }) });
      else set({ save: later ? "dirty" : "failed", issues: result.conflict ? [] : result.issues, ...(result.conflict ? { conflict: true } : {}) });
      if (later) schedule();
      return result.ok;
    });
  }

  function save(): Promise<boolean> {
    return write("save");
  }

  return {
    /** A fresh copy from the server: nothing unsaved, no conflict. */
    loaded(at: string | undefined, fields: { published: boolean; draft: boolean; publishedAt?: string | undefined }): void {
      clearTimeout(timer);
      revision = at;
      written = generation;
      set({ save: "clean", conflict: false, issues: [], published: fields.published, draft: fields.draft, publishedAt: fields.publishedAt ?? null });
    },
    /** The entry was changed here. */
    edited(): void {
      generation++;
      set({ save: "dirty" });
      schedule();
    },
    save,
    publish: () => write("publish"),
    unpublish(): Promise<boolean> {
      return inTurn(async () => {
        const result = await call(() => options.api().unpublishEntry(options.id()));
        revision = result.revision ?? revision;
        set({ issues: result.ok ? [] : result.issues, ...(result.ok ? { published: false, draft: true, publishedAt: null } : { save: "failed" }) });
        return result.ok;
      });
    },
    /** Any other write to the entry (restoring a version, say), in its turn. The owner then reloads. */
    perform(work: () => Promise<SaveResult>): Promise<boolean> {
      clearTimeout(timer);
      return inTurn(async () => {
        const result = await call(work);
        revision = result.revision ?? revision;
        set({ issues: result.ok ? [] : result.issues, ...(result.ok ? {} : result.conflict ? { conflict: true } : { save: "failed" }) });
        return result.ok;
      });
    },
    /**
     * Throws the saved draft away, after any write already on its way, and says what was taken: the draft's version
     * and the scheduled publishes that went with it (UNDO-2). The owner then reloads.
     */
    discard(): Promise<{ ok: boolean; discarded: DiscardedDraft | null }> {
      clearTimeout(timer);
      return inTurn(async () => {
        let discarded: DiscardedDraft | null = null;
        const result = await call(async () => ((discarded = await options.api().discardDraft(options.id())), { ok: true }));
        if (!result.ok) set({ save: "failed", issues: result.issues });
        return { ok: result.ok, discarded };
      });
    },
    /** Resolves once nothing more can be saved: what is pending is saved, and a write on its way has come back. */
    async settle(): Promise<void> {
      if (!conflict && (status === "dirty" || status === "failed")) await save();
      else await inTurn(() => Promise.resolve());
    },
    /** Whether leaving now would lose something: changes not saved, a save that failed, or a conflict. */
    unsaved: () => conflict || status === "dirty" || status === "failed" || status === "saving",
    status: () => status,
    conflicted: () => conflict,
    revision: () => revision,
  };
}

export type Draft = ReturnType<typeof createDraft>;
