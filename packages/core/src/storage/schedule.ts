import type { Db } from "../db/types";
import { ENTRIES, SCHEDULE } from "../schema/names";

export type ScheduledAction = "publish" | "unpublish";

/** A publish or unpublish waiting for its time. */
export interface Scheduled {
  id: string;
  entry: string;
  type: string;
  action: ScheduledAction;
  /** ISO 8601, UTC. */
  at: string;
  createdBy: string | null;
  /** Set when it came due and couldn't be done; it then waits to be removed. */
  error: string | null;
}

export interface ScheduleApi {
  /** Publishes or unpublishes the entry at `at`. Needs the right to publish it. Returns the schedule item's id. */
  schedule(id: string, action: ScheduledAction, at: string | Date): Promise<string>;
  /** Takes a scheduled change off the list before it happens. */
  unschedule(scheduleId: string): Promise<void>;
  /** Moves a scheduled change to another time, or makes it the other action. A failed one is tried again then. */
  reschedule(scheduleId: string, at: string | Date, action?: ScheduledAction): Promise<void>;
  /**
   * Does a scheduled change now, as its time coming would: done, it leaves the list; refused, it stays, with why.
   * A failed one is tried again. Needs the right to publish the entry.
   */
  runNow(scheduleId: string): Promise<{ ok: boolean; error: string | null }>;
  /** What is scheduled, soonest first: for one entry, or for all. */
  scheduled(options?: { entry?: string }): Promise<Scheduled[]>;
}

interface Row {
  id: string;
  entry: string;
  type: string;
  action: ScheduledAction;
  at: Date | string;
  created_by: string | null;
  error: string | null;
}
const toScheduled = (row: Row): Scheduled => ({ id: row.id, entry: row.entry, type: row.type, action: row.action, at: new Date(row.at).toISOString(), createdBy: row.created_by, error: row.error });
const SELECT = `select s.id, s.entry_id as entry, e.type, s.action, s.at, s.created_by, s.error from ${SCHEDULE} s join ${ENTRIES} e on e.id = s.entry_id`;

/** How long a claim on a due change holds. One whose publish never finished (the process died) is tried again after it. */
export const CLAIM_MS = 5 * 60_000;

/** The table behind scheduled publishing. Access rules and the actions themselves are the Cms's. */
export function createScheduleStore(db: Db) {
  return {
    async add(entry: string, action: ScheduledAction, at: Date, user: string | null): Promise<string> {
      if (action !== "publish" && action !== "unpublish") throw new Error(`Can't schedule "${String(action)}".`);
      if (Number.isNaN(at.getTime())) throw new Error("A scheduled change needs a valid time.");
      // SCHED-7: one publish and one unpublish an entry: another replaces the one that stands.
      return db.transaction(async (tx) => {
        await tx.query(`select 1 from ${ENTRIES} where id = $1 for update`, [entry]);
        const { rows } = await tx.query<{ id: string }>(`select id from ${SCHEDULE} where entry_id = $1 and action = $2 order by at, id limit 1`, [entry, action]);
        if (rows[0]) {
          await tx.query(`update ${SCHEDULE} set at = $2, created_by = $3, error = null, claimed_at = null where id = $1`, [rows[0].id, at.toISOString(), user]);
          return rows[0].id;
        }
        const id = `sched-${crypto.randomUUID()}`;
        await tx.query(`insert into ${SCHEDULE} (id, entry_id, action, at, created_by) values ($1, $2, $3, $4, $5)`, [id, entry, action, at.toISOString(), user]);
        return id;
      });
    },
    async get(id: string): Promise<Scheduled | null> {
      const { rows } = await db.query<Row>(`${SELECT} where s.id = $1`, [id]);
      return rows[0] ? toScheduled(rows[0]) : null;
    },
    async move(id: string, action: ScheduledAction, at: Date): Promise<void> {
      if (action !== "publish" && action !== "unpublish") throw new Error(`Can't schedule "${String(action)}".`);
      if (Number.isNaN(at.getTime())) throw new Error("A scheduled change needs a valid time.");
      await db.transaction(async (tx) => {
        // Moved to the other action, it replaces the one of that action that stood (SCHED-7).
        await tx.query(`delete from ${SCHEDULE} where action = $2 and id <> $1 and entry_id = (select entry_id from ${SCHEDULE} where id = $1)`, [id, action]);
        await tx.query(`update ${SCHEDULE} set action = $2, at = $3, error = null, claimed_at = null where id = $1`, [id, action, at.toISOString()]);
      });
    },
    /** Clears a failure, so the change can be claimed again. */
    async retry(id: string): Promise<void> {
      await db.query(`update ${SCHEDULE} set error = null, claimed_at = null where id = $1 and error is not null`, [id]);
    },
    async remove(id: string): Promise<void> {
      await db.query(`delete from ${SCHEDULE} where id = $1`, [id]);
    },
    async list(entry?: string): Promise<Scheduled[]> {
      const { rows } = await db.query<Row>(`${SELECT} ${entry ? "where s.entry_id = $1" : ""} order by s.at, s.id`, entry ? [entry] : []);
      return rows.map(toScheduled);
    },
    /** What has come due and hasn't failed, soonest first, unless another run has it in hand. */
    async due(now: Date): Promise<Scheduled[]> {
      const { rows } = await db.query<Row>(
        `${SELECT} where s.at <= $1 and s.error is null and (s.claimed_at is null or s.claimed_at < $1::timestamptz - $2 * interval '1 millisecond') order by s.at, s.id`,
        [now.toISOString(), CLAIM_MS],
      );
      return rows.map(toScheduled);
    },
    /**
     * Claims a due change for one run, in one statement, so two runs don't both do it (SAFE-7). It stays on the list
     * until it is done: a run that dies with it in hand leaves it to be claimed again once the claim runs out.
     */
    async claim(id: string, now: Date): Promise<boolean> {
      const { rows } = await db.query(
        `update ${SCHEDULE} set claimed_at = $2 where id = $1 and error is null and (claimed_at is null or claimed_at < $2::timestamptz - $3 * interval '1 millisecond') returning id`,
        [id, now.toISOString(), CLAIM_MS],
      );
      return rows.length > 0;
    },
    async fail(id: string, error: string): Promise<void> {
      await db.query(`update ${SCHEDULE} set error = $2, claimed_at = null where id = $1`, [id, error]);
    },
  };
}
