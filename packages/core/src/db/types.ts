export interface QueryResult<Row> {
  rows: Row[];
  rowCount: number;
}

export interface QueryOptions {
  /**
   * A statement read again and again whose best plan doesn't depend on its parameters: the page statement, which
   * finds every row by key and takes longer to plan than to run. It is planned once and the plan kept (FETCH-2).
   * Every other statement is planned as PostgreSQL decides. Ignored inside a transaction.
   */
  generic?: boolean;
  /**
   * A statement there are too many kinds of to keep a plan of each (a page read's second statement, READ-1): it is
   * parsed and planned on every use, and nothing of it stays on the connection. A kept plan of one holds megabytes there.
   */
  unprepared?: boolean;
}

export interface Queryable {
  query<Row = Record<string, unknown>>(sql: string, params?: readonly unknown[], options?: QueryOptions): Promise<QueryResult<Row>>;
}

export interface Db extends Queryable {
  /** Runs several semicolon-separated statements without parameters. */
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  /** Runs `work` while holding an advisory lock on `key`, across every process using this database. A second caller waits. */
  lock<T>(key: number, work: () => Promise<T>): Promise<T>;
  /**
   * Calls `onMessage` with the payload of every `NOTIFY` on `channel`, from any connection to this database,
   * until the returned function is called. Resolves once it is listening.
   */
  listen?(channel: string, onMessage: (payload: string) => void): Promise<() => Promise<void>>;
}
