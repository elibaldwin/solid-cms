export interface InvalidationEvent {
  /**
   * "delete" is the deletion of an entry that was published; "import" is a bulk load, which changes many; "redirect" is a
   * change to the redirects; "everything" is a purge of every page, as a deploy asks for.
   */
  reason: "publish" | "unpublish" | "delete" | "import" | "redirect" | "everything";
  /** The entry that changed. Empty for an import, a redirect and everything: `tags` lists what changed. */
  entry: string;
  /**
   * What may have changed (DEPS-1): the entry's own tag, its views that read what changed (`<id>~<view>`), the views of
   * what refers to it when it comes or goes, the lists it joins, leaves or changes in (DEPS-2: `l:<list>`, `l:<list>:<value>`),
   * its type's globals (`g:<type>`), and the addresses whose answer changed (PURGE-3: `a:<path>`). Empty for everything.
   */
  tags: string[];
}

export type InvalidationListener = (event: InvalidationEvent) => void | Promise<void>;
