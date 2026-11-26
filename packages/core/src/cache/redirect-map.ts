/**
 * The redirects' ends in memory, for drawing a link to a redirected path straight to where it ends (REDIR-7): read in
 * one query, reread when `refresh` is called (after a change in this process) and every `everyMs` (for changes made by
 * another process). `version` counts the changes seen; `onChange` is called once for each, however many redirects it
 * changed.
 */
export interface RedirectMap {
  /** Where a redirect at `path` (no closing slash, no query) ends, or undefined. */
  lookup(path: string): string | undefined;
  readonly version: number;
  /** Rereads the redirects; true when what they lead to changed. Calls made while one runs share its next run. */
  refresh(): Promise<boolean>;
  /** Resolves once the first read is done. */
  readonly ready: Promise<void>;
  stop(): void;
}

export function createRedirectMap(read: () => Promise<Map<string, string>>, options: { everyMs?: number; onChange?: (version: number) => void } = {}): RedirectMap {
  let ends = new Map<string, string>();
  let version = 0;
  let running: Promise<boolean> | undefined;
  let again = false;
  const same = (a: Map<string, string>, b: Map<string, string>) => a.size === b.size && [...a].every(([path, to]) => b.get(path) === to);
  const once = async (): Promise<boolean> => {
    const next = await read();
    if (same(next, ends)) return false;
    ends = next;
    version++;
    options.onChange?.(version);
    return true;
  };
  const refresh = (): Promise<boolean> => {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      let changed = false;
      try {
        do {
          again = false;
          changed = (await once()) || changed;
        } while (again);
      } catch (error) {
        console.warn("Couldn't read the redirects for drawing links:", error instanceof Error ? error.message : error);
      } finally {
        running = undefined;
      }
      return changed;
    })();
    return running;
  };
  // The first read sets the map without counting as a change: no page was drawn before it.
  const ready = read().then(
    (first) => {
      ends = first;
    },
    (error: unknown) => console.warn("Couldn't read the redirects for drawing links:", error instanceof Error ? error.message : error),
  );
  const timer = options.everyMs && options.everyMs > 0 ? setInterval(() => void ready.then(refresh), options.everyMs) : undefined;
  (timer as { unref?: () => void } | undefined)?.unref?.();
  return {
    lookup: (path) => ends.get(path),
    get version() {
      return version;
    },
    refresh: () => ready.then(refresh),
    ready,
    stop: () => clearInterval(timer),
  };
}
