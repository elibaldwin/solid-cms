import type { Db, Queryable } from "./types";

export interface RoundTripLog {
  readonly statements: readonly string[];
  readonly count: number;
  reset(): void;
}

/**
 * The round trips a page read takes, and the editor's read of unsaved content: the same for every page, whatever it
 * references, nests or lists (READ-1). The first finds what the page holds, the second reads only that.
 */
export const PAGE_READ_STEPS = 2;

/** Wraps a database so every statement sent to it is recorded. One statement is one round trip. */
export function instrument(db: Db): { db: Db; log: RoundTripLog } {
  const statements: string[] = [];
  const record = (target: Queryable): Queryable => ({
    query(sql, params, options) {
      statements.push(sql);
      return target.query(sql, params, options);
    },
  });
  const log: RoundTripLog = {
    statements,
    get count() {
      return statements.length;
    },
    reset() {
      statements.length = 0;
    },
  };
  return {
    log,
    db: {
      ...record(db),
      exec(sql) {
        statements.push(sql);
        return db.exec(sql);
      },
      transaction: (fn) => db.transaction((tx) => fn(record(tx))),
      close: () => db.close(),
      lock: (key, work) => db.lock(key, work),
    },
  };
}
